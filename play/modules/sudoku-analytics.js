const origin = 'https://smartpuzzlesapps.online';
const gamePath = /^\/play\/sudoku\/(?:ja\/|ko\/|zh-Hans\/|zh-Hant\/)?$/;
const consentKey = 'smart-sudoku-analytics-v1';
const consentLifetime = 180 * 24 * 60 * 60 * 1000;

function savedConsent(view) {
  try {
    const stored = JSON.parse(view.localStorage.getItem(consentKey));
    if (typeof stored?.allowed === 'boolean' && Number.isFinite(stored.expires) &&
        stored.expires > Date.now()) return stored;
  } catch {
    // Unavailable storage has no previous opt-in.
  }
  return null;
}

function isConsentStorageEvent(view, event) {
  return event.storageArea === view.localStorage && (event.key === consentKey || event.key === null);
}

// A daily or lesson link can drop the QA query. Keep the exclusion in this tab.
function isQASession(view) {
  const key = 'smart-sudoku-qa-session';
  try {
    if (new URLSearchParams(view.location.search).has('qa')) {
      view.sessionStorage.setItem(key, '1');
      return true;
    }
    return view.sessionStorage.getItem(key) === '1';
  } catch {
    // Skip optional measurement if this tab cannot retain the exclusion.
    return true;
  }
}

export function attachSudokuAnalytics({ measurementId, gameRoot, view = window }) {
  const { document, location } = view;
  if (!/^G-[A-Z0-9]{6,20}$/.test(measurementId ?? '') || !gameRoot ||
      location.origin !== origin || !gamePath.test(location.pathname) ||
      view.navigator.webdriver || /bot\b|crawler|spider|headless/i.test(view.navigator.userAgent) ||
      isQASession(view)) return null;

  const disabledKey = `ga-disable-${measurementId}`;
  let script;
  let loaded = false;
  let sent = false;
  let active = true;
  let suspended = false;
  let consentExpires = 0;

  function applyConsent(expiry) {
    consentExpires = expiry > Date.now() ? expiry : 0;
    view[disabledKey] = !consentExpires;
    if (!consentExpires && script && !loaded) {
      script.onload = script.onerror = null;
      script.remove();
      script = undefined;
    }
  }

  function readConsent() {
    const choice = savedConsent(view);
    applyConsent(choice?.allowed ? choice.expires : 0);
  }
  readConsent();

  function startIfEligible() {
    if (!active || suspended) return;
    if (consentExpires <= Date.now() || isQASession(view)) {
      applyConsent(0);
      return;
    }
    if (sent || document.prerendering || document.visibilityState !== 'visible' ||
        gameRoot.dataset.ready !== 'true' ||
        !gameRoot.querySelector('[role="grid"][aria-label="Sudoku"]')) return;
    if (!loaded) {
      if (script) return;
      const tag = document.createElement('script');
      script = tag;
      tag.async = true;
      tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      tag.onload = () => {
        if (script !== tag) return;
        loaded = true;
        startIfEligible();
      };
      tag.onerror = () => {
        if (script !== tag) return;
        tag.remove();
        script = undefined;
      };
      document.head.append(tag);
      return;
    }

    sent = true;
    view.dataLayer ??= [];
    function gtag() { view.dataLayer.push(arguments); }
    const deniedAds = {
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    };
    gtag('consent', 'default', { ...deniedAds, analytics_storage: 'denied' });
    gtag('consent', 'update', { ...deniedAds, analytics_storage: 'granted' });
    gtag('js', new Date());
    const safePage = { page_location: origin + location.pathname, page_referrer: '' };
    gtag('config', measurementId, {
      ...safePage,
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    gtag('event', 'sudoku_game_visit', { ...safePage, send_to: measurementId });
  }

  function setAllowed(value) {
    if (!active) return;
    const allowed = value === true;
    const expires = Date.now() + consentLifetime;
    applyConsent(allowed ? expires : 0);
    try {
      view.localStorage.setItem(consentKey, JSON.stringify({ allowed, expires }));
    } catch {
      // The in-memory choice still applies to this page.
    }
    startIfEligible();
  }

  function onStorage(event) {
    if (suspended || !isConsentStorageEvent(view, event)) return;
    readConsent();
    startIfEligible();
  }
  function suspend(event) {
    if (!event.persisted) return;
    suspended = true;
    applyConsent(0);
  }
  function resume(event) {
    if (!event.persisted) return;
    readConsent();
    suspended = false;
    startIfEligible();
  }

  const readyObserver = new view.MutationObserver(startIfEligible);
  readyObserver.observe(gameRoot, { attributes: true, attributeFilter: ['data-ready'] });
  document.addEventListener('visibilitychange', startIfEligible);
  document.addEventListener('prerenderingchange', startIfEligible);
  view.addEventListener('storage', onStorage);
  view.addEventListener('pagehide', suspend);
  view.addEventListener('pageshow', resume);
  startIfEligible();

  return {
    get allowed() { return active && consentExpires > Date.now(); },
    setAllowed,
    dispose() {
      active = false;
      applyConsent(0);
      readyObserver.disconnect();
      document.removeEventListener('visibilitychange', startIfEligible);
      document.removeEventListener('prerenderingchange', startIfEligible);
      view.removeEventListener('storage', onStorage);
      view.removeEventListener('pagehide', suspend);
      view.removeEventListener('pageshow', resume);
    },
  };
}

export function mountSudokuAnalyticsControls({ measurementId, gameRoot, controls, view = window }) {
  const allow = controls?.querySelector('[data-analytics-allow]');
  const decline = controls?.querySelector('[data-analytics-decline]');
  const status = controls?.querySelector('[data-analytics-status]');
  if (!allow || !decline || !status) return null;

  const analytics = attachSudokuAnalytics({ measurementId, gameRoot, view });
  if (!analytics) return null;
  let choice = savedConsent(view);
  controls.hidden = false;
  controls.open = choice === null;

  function updateControls() {
    const allowed = analytics.allowed;
    status.textContent = allowed ? status.dataset.on : status.dataset.off;
    allow.setAttribute('aria-pressed', String(allowed));
    const refused = choice?.allowed === false && choice.expires > Date.now() && !allowed;
    decline.setAttribute('aria-pressed', String(refused));
  }
  function select(allowed) {
    analytics.setAllowed(allowed);
    choice = { allowed, expires: Date.now() + consentLifetime };
    updateControls();
  }
  function optIn() { select(true); }
  function optOut() { select(false); }
  function onStorage(event) {
    if (!isConsentStorageEvent(view, event)) return;
    choice = savedConsent(view);
    updateControls();
  }
  function onPageShow(event) {
    if (!event.persisted) return;
    choice = savedConsent(view);
    updateControls();
  }

  allow.addEventListener('click', optIn);
  decline.addEventListener('click', optOut);
  controls.addEventListener('toggle', updateControls);
  view.document.addEventListener('visibilitychange', updateControls);
  view.addEventListener('storage', onStorage);
  view.addEventListener('pageshow', onPageShow);
  updateControls();
  return {
    dispose() {
      analytics.dispose();
      allow.removeEventListener('click', optIn);
      decline.removeEventListener('click', optOut);
      controls.removeEventListener('toggle', updateControls);
      view.document.removeEventListener('visibilitychange', updateControls);
      view.removeEventListener('storage', onStorage);
      view.removeEventListener('pageshow', onPageShow);
      controls.hidden = true;
    },
  };
}
