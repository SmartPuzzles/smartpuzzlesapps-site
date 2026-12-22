import {validateSudoku} from './numbers.js';
import {getSudokuCoach,applySudokuCoachAction} from './sudoku-coach.js?v=20261222-app-coach';
import {createSudokuState,updateSudokuEntry,eraseSudokuEntry,setSudokuColor,autoPencilState,getSudokuHighlights,SUDOKU_COLOURS} from './sudoku-state.js';
import {SUDOKU_UI_TEXT} from './sudoku-ui-text.js?v=20261222-app-coach';
import {createWebRewards,createGoogleWebRewardProvider} from './web-rewards.js?v=20261222-app-coach';
const copy=x=>JSON.parse(JSON.stringify(x));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colourInk=['#fff','#000','#000','#000','#000','#fff','#fff','#000'];
const coordinate=(r,c)=>String.fromCharCode(65+r)+(c+1);
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const save=(k,x)=>{try{localStorage.setItem(k,JSON.stringify(x))}catch{}};

const appStoreUrl='https://apps.apple.com/app/apple-store/id6758866615?pt=128517713&ct=web_play&mt=8';
const appNudgeLabels={
 en:{title:'Smart Sudoku for iPhone & iPad',desc:'Unlimited AI Coach plans, daily streaks and offline play.',cta:'App Store ↗'},
 'zh-Hant':{title:'Smart Sudoku iPhone／iPad 版',desc:'支援無限 AI 教練方案、每日連勝同離線解題。',cta:'App Store 下載 ↗'},
 'zh-Hans':{title:'Smart Sudoku iPhone／iPad 版',desc:'支持无限 AI 教练方案、每日连胜与离线解题。',cta:'App Store 下载 ↗'},
 ja:{title:'iPhone・iPad版 Smart Sudoku',desc:'AIコーチの無制限プランや毎日の記録・オフライン対応。',cta:'App Store ↗'},
 ko:{title:'iPhone·iPad용 Smart Sudoku',desc:'무제한 AI 코치 플랜, 일일 연속 기록과 오프라인 플레이.',cta:'App Store ↗'},
};
const advancedDifficultyLabels={
 en:{hard:'Hard',expert:'Expert'},
 'zh-Hant':{hard:'困難',expert:'專家'},
 'zh-Hans':{hard:'困难',expert:'专家'},
 ja:{hard:'上級',expert:'エキスパート'},
 ko:{hard:'어려움',expert:'전문가'},
};

const shareLabels = {
 "en": [
  "Copy puzzle link",
  "Puzzle link copied.",
  "Copy this puzzle link"
 ],
 "zh-Hant": [
  "複製題目連結",
  "已複製題目連結。",
  "複製呢條題目連結"
 ],
 "zh-Hans": [
  "复制题目链接",
  "已复制题目链接。",
  "复制这条题目链接"
 ],
 "ja": [
  "問題のリンクをコピー",
  "問題のリンクをコピーしました。",
  "この問題のリンクをコピー"
 ],
 "ko": [
  "문제 링크 복사",
  "문제 링크를 복사했어요.",
  "이 문제의 링크 복사"
 ]
};

const dailyLabels={
 "en": [
  "Play today’s 6×6 puzzle",
  "Daily puzzle",
  "Hong Kong date",
  "That daily puzzle is unavailable. Your regular game is open."
 ],
 "zh-Hant": [
  "玩今日嘅 6×6 數獨",
  "每日數獨",
  "香港日期",
  "暫時開唔到呢道每日題，已打開你平時玩嘅棋局。"
 ],
 "zh-Hans": [
  "玩今天的 6×6 数独",
  "每日数独",
  "香港日期",
  "暂时无法打开这道每日题，已打开你平时的棋局。"
 ],
 "ja": [
  "今日の 6×6 数独で遊ぶ",
  "日替わり数独",
  "香港の日付",
  "日替わり問題を開けなかったため、通常の盤面を開きました。"
 ],
 "ko": [
  "오늘의 6×6 스도쿠 풀기",
  "오늘의 스도쿠",
  "홍콩 날짜",
  "이 날짜의 문제를 열 수 없어 평소에 풀던 퍼즐을 열었습니다."
 ]
};

const nativeShareLabels={
 "en": [
  "Share puzzle",
  "Try this Sudoku puzzle",
  "Try this daily Sudoku"
 ],
 "zh-Hant": [
  "分享題目",
  "試下解呢道數獨",
  "試下解呢道每日數獨"
 ],
 "zh-Hans": [
  "分享题目",
  "试试这道数独",
  "试试这道每日数独"
 ],
 "ja": [
  "問題を共有",
  "この数独に挑戦",
  "日替わり数独に挑戦"
 ],
 "ko": [
  "퍼즐 공유",
  "이 스도쿠에 도전해 보세요",
  "오늘의 스도쿠에 도전해 보세요"
 ]
};

const dateKey=/^\d{4}-\d{2}-\d{2}$/;
const dailyKey=/^daily-(9x9-)?(\d{4}-\d{2}-\d{2})$/;

function dailyFromKey(key) {
 const match=dailyKey.exec(key);
 return match ? {day:match[2],size:match[1]?9:6} : null;
}

function keyForDay(day,size) {
 return size===9 ? `daily-9x9-${day}` : `daily-${day}`;
}

function localPuzzleDay() {
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Hong_Kong',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const fields=Object.fromEntries(parts.map(({type,value})=>[type,value]));
 return `${fields.year}-${fields.month}-${fields.day}`;
}

function requestedDaily(today) {
 const params=new URL(location.href).searchParams;
 const classic=params.getAll('daily9');
 const mini=params.getAll('daily');
 const values=classic.length?classic:mini;
 if(values.length!==1||(classic.length&&mini.length))return null;
 const [value]=values;
 const day=value==='today'?today:value;
 return dateKey.test(day)?{day,size:classic.length?9:6}:null;
}

const printLabels={"en": "Print original puzzle", "zh-Hant": "列印原題", "zh-Hans": "打印原题", "ja": "問題を印刷", "ko": "원본 퍼즐 인쇄"};
const recentLabels={"en": "Recent daily puzzles", "zh-Hant": "最近嘅每日題", "zh-Hans": "最近的每日题", "ja": "最近の日替わり問題", "ko": "최근 일일 퍼즐"};

const progressLabels={
 en:['Continue {date}','In progress','Solved'],
 'zh-Hant':['繼續玩 {date}','未完成','已完成'],
 'zh-Hans':['继续做 {date} 的题','未完成','已完成'],
 ja:['{date}の続きを解く','途中','クリア済み'],
 ko:['{date} 문제 이어 풀기','푸는 중','완료']
};

const archiveLabels={
 en:['Choose a daily puzzle by date','Puzzle date','Open puzzle','No puzzle of this size is available for that date.'],
 'zh-Hant':['按日期揀每日題','題目日期','開啟題目','呢日冇呢個尺寸嘅題目。'],
 'zh-Hans':['按日期选每日题','题目日期','打开题目','这一天没有这个尺寸的题目。'],
 ja:['日付から問題を選ぶ','問題の日付','問題を開く','この日付には、このサイズの問題がありません。'],
 ko:['날짜로 일일 퍼즐 고르기','퍼즐 날짜','퍼즐 열기','이 날짜에는 이 크기의 퍼즐이 없어요.']
};

function isDailyPuzzle(puzzle,day,size) {
 return puzzle?.key===keyForDay(day,size)&&puzzle.size===size;
}

function expandDailyPuzzles(bank, size) {
 if (bank?.version !== 2 || bank.size !== size || !bank.puzzles
     || Array.isArray(bank.puzzles) || typeof bank.puzzles !== 'object') {
  throw new Error('Invalid daily puzzle bank');
 }
 const rows = Object.entries(bank.puzzles);
 if (!rows.length) throw new Error('Empty daily puzzle bank');
 return Object.fromEntries(rows.map(([day, item]) => {
  const [digits, clues, difficulty] = Array.isArray(item) ? item : [];
  if (!dateKey.test(day)
      || typeof digits !== 'string' || digits.length !== size * size
      || [...digits].some(digit => digit < '1' || digit > String(size))
      || typeof clues !== 'string' || clues.length !== Math.ceil(size * size / 4) || !/^[0-9a-f]+$/.test(clues)
      || !['easy', 'medium', 'hard', 'expert'].includes(difficulty)) {
   throw new Error('Invalid daily puzzle');
  }
  const solution = [];
  const puzzle = [];
  const mask = [...clues].map(value => Number.parseInt(value, 16));
  for (let row = 0; row < size; row++) {
   const values = [...digits.slice(row * size, (row + 1) * size)].map(Number);
   solution.push(values);
   puzzle.push(values.map((value, column) => {
    const index = row * size + column;
    return mask[index >> 2] & (8 >> (index % 4)) ? value : 0;
   }));
  }
  return [day, {key: keyForDay(day, size), size, difficulty, puzzle, solution}];
 }));
}

async function fetchDailyPuzzles(size, signal, requiredDay) {
 const url = version => new URL(`../data/numbers/daily-sudoku-${size}x${size}-v${version}.json`, import.meta.url);
 try {
  const compact = await fetch(url(2), {signal});
  if (!compact.ok) throw new Error('Compact daily puzzle unavailable');
  const puzzles = expandDailyPuzzles(await compact.json(), size);
  if (!requiredDay || Object.hasOwn(puzzles, requiredDay)) return puzzles;
 } catch (error) {
  if (signal.aborted) throw error;
 }
 const response = await fetch(url(1), {signal});
 if (!response.ok) throw new Error('Daily puzzle unavailable');
 const {puzzles} = await response.json();
 return puzzles;
}

async function loadDaily({day,size},today,signal) {
 const puzzles=await fetchDailyPuzzles(size,signal,day);
 const puzzle=puzzles?.[day];
 if(!isDailyPuzzle(puzzle,day,size))return null;
 const weekStart=new Date(`${today}T00:00:00Z`);
 weekStart.setUTCDate(weekStart.getUTCDate()-6);
 const earliest=weekStart.toISOString().slice(0,10);
 const archived=Object.keys(puzzles).filter(date=>dateKey.test(date)&&date<=today&&isDailyPuzzle(puzzles[date],date,size)).sort();
 const recent=archived.filter(date=>date>=earliest).reverse().map(date=>({date,puzzle:puzzles[date]}));
 return {puzzle,recent,archived};
}

function requestedPuzzle(bank) {
 const values=new URL(location.href).searchParams.getAll('puzzle');
 if(values.length!==1 || !/^[A-Za-z0-9-]{1,64}$/.test(values[0]))return null;
 return bank.find(entry=>entry.key===values[0])||null;
}

function puzzleLink(key) {
 const url=new URL(location.href);
 const qa=url.searchParams.getAll('qa').includes('1');
 url.search='';
 url.hash='';
 const daily=dailyFromKey(key);
 if(daily)url.searchParams.set(daily.size===9?'daily9':'daily',daily.day);
 else url.searchParams.set('puzzle',key);
 if(qa)url.searchParams.set('qa','1');
 return url.href;
}

export function mountSudoku(root,options={}){
 const locale=SUDOKU_UI_TEXT[options.locale]?options.locale:'en',t=SUDOKU_UI_TEXT[locale];
 const text=(key,values={})=>Object.entries(values).reduce((v,[k,x])=>v.replaceAll(`{${k}}`,x),t[key]||key);
 const storageKey='smartpuzzles:web:sudoku:v2';
 const sharedPrefix=storageKey+':shared:';
 const sharedStorage=key=>sharedPrefix+key;
 const [copyLink,copiedLink,selectLink]=shareLabels[locale]||shareLabels.en;
 const [,dailyTitle,dailyZone,dailyUnavailable]=dailyLabels[locale]||dailyLabels.en;
 const canNativeShare=typeof navigator.share==='function';
 const [nativeShareLabel,challengeText,dailyChallengeText]=nativeShareLabels[locale]||nativeShareLabels.en;
 let isSharedPuzzle=false,shareFallback=false,recentDaily=[],archivedDaily=[];
 let homeDaily=[];
 let practiceBank=null;
 const [archiveTitle,archiveDate,archiveOpen,archiveUnavailable]=archiveLabels[locale]||archiveLabels.en;
 const rewards=options.rewards||createWebRewards({provider:createGoogleWebRewardProvider()});
 let dead=false,bank=[],puzzle=null,state=null,history=[],future=[],lesson=null,step=0,applied=false,settingsOpen=false,paused=false,elapsed=0,message=t.ready,errors=[],ad=null,request=null,resolvePrompt=null,celebrated=false,rewardGeneration=0,expanded=false;
 const abort=new AbortController();
 if(!document.querySelector('link[data-sudoku-tools]')){const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./sudoku-game.css?v=20261222-app-coach',import.meta.url).href;link.dataset.sudokuTools='';document.head.append(link)}
 root.classList.add('sudoku-tools');
 const button=(name,label,extra='')=>`<button type="button" data-action="${name}" ${extra}>${esc(label)}</button>`;
 const disabled=()=>paused||rewards.busy||Boolean(lesson);
 function persist(){if(state)save(isSharedPuzzle?sharedStorage(puzzle.key):storageKey,{...state,elapsed,celebrated})}
 function remember(){history.push(copy(state));if(history.length>100)history.shift();future=[]}
 function wrong(){const result=[];state.board.forEach((row,r)=>row.forEach((v,c)=>{if(v&&v!==puzzle.solution[r][c])result.push(r*puzzle.size+c)}));return result}
 function analyse(){return getSudokuCoach(state.board,{notes:state.center,locale,solution:puzzle.solution,givens:puzzle.puzzle})}
 function boardIsComplete(){return state.board.every(row=>row.every(Boolean))&&validateSudoku(state.board,puzzle.puzzle).complete}
 function complete(){if(boardIsComplete()){message=t.solved;if(!celebrated){celebrated=true;options.onComplete?.({gameId:'sudoku',puzzleId:puzzle.key,size:puzzle.size})}}}
 function createBoardState(progress=null){
  if(!progress?.board&&isSharedPuzzle&&Array.isArray(puzzle.practiceCenter)){
   return createSudokuState(puzzle,{key:puzzle.key,board:puzzle.puzzle,center:puzzle.practiceCenter,mode:'center'});
  }
  return createSudokuState(puzzle,progress);
 }
 function choose(size=9,difficulty='easy',next=false,saved=null,updateAddress=false){
  const previousKey=puzzle?.key;
  const pool=bank.filter(p=>p.size===size&&p.difficulty===difficulty);if(!pool.length)return;
  const prior=pool.findIndex(p=>p.key===puzzle?.key);
  puzzle=(saved&&bank.find(p=>p.key===saved.key))||pool[next?(prior+1)%pool.length:0];
  const storedProgress=saved??(isSharedPuzzle?read(sharedStorage(puzzle.key)):null);
  const progress=storedProgress?.key===puzzle.key?storedProgress:null;
  state=createBoardState(progress);shareFallback=false;history=[];future=[];lesson=null;errors=[];elapsed=Number.isFinite(progress?.elapsed)?Math.max(0,progress.elapsed):0;celebrated=Boolean(progress?.celebrated);paused=false;message=t.ready;render();persist();
  options.onPuzzleChange?.(isSharedPuzzle ? puzzleLink(puzzle.key) : null, updateAddress && previousKey!==puzzle.key);
 }
 function showMessage(key){message=t[key]||key;render()}
 function mutate(result){if(!result.changed){showMessage(result.reason||'noChange');return}remember();state=result.state;errors=[];message=t.ready;complete();render();persist()}
 function timer(){return `${Math.floor(elapsed/60)}:${String(elapsed%60).padStart(2,'0')}`}
 function lessonHTML(){
  if(!lesson)return '';
  const s=lesson.steps?.[step];
  const guide=lesson.status==='needs-notes',canApply=['place','eliminate'].includes(lesson.action?.type);
  const tier=lesson.difficultyTier||'basic';
  const tierLabels={basic:'Basic',tough:'Tough',advanced:'Advanced',expert:'Expert',master:'Master'};
  const overviewHtml=lesson.overview?`<div class="coach-overview"><strong>Understanding This Technique</strong><p>${esc(lesson.overview)}</p></div>`:'';
  return `<aside class="sudoku-coach-sheet" role="region" aria-label="${esc(t.coach)}"><header><div class="coach-head-title"><h2>${esc(lesson.title||t.coach)}</h2><span class="coach-tier tier-${esc(tier)}">${esc(tierLabels[tier]||tier)}</span></div>${button('close-coach',t.close,'class="close-coach"')}</header>${overviewHtml}<p class="step-counter">${esc(text('step',{n:step+1,total:lesson.steps?.length||1}))}</p><h3>${esc(s?.title||'')}</h3><p>${esc(s?.text||(guide?t.needsNotes:t.noStep))}</p><div class="coach-controls">${button('previous',t.previous,step===0?'disabled':'')}${button('next',t.next,step>=(lesson.steps?.length||1)-1?'disabled':'')}${guide?button('guide-auto',t.auto):canApply?button('apply',applied?t.coachApplied:t.apply,applied||step<(lesson.steps?.length||1)-1?'disabled':''):''}</div></aside>`;
 }
 const guideLabels={"en":"Read the Sudoku solving guides","zh-Hant":"睇數獨解題教學","zh-Hans":"查看数独解题指南","ja":"ナンプレの解き方を見る","ko":"스도쿠 풀이 가이드 보기"};
 function adHTML(){
  if(!ad)return '';
  const appInfo=appNudgeLabels[locale]||appNudgeLabels.en;
  const headline=ad.type==='confirm'?t[ad.kind==='coach'?'adCoach':'adHint']:ad.type==='info'?(ad.fallback?t.adFailedTitle:t.notice):t.adLoading;
  const body=ad.type==='confirm'?t.adPrompt:ad.type==='info'?ad.message:t.adLoading;
  const guide = ad.helpGuide ? `<p><a data-sudoku-help-guide href="/learn/sudoku/${locale==='en'?'':locale+'/'}">${esc(guideLabels[locale])}</a></p>` : '';
  const appLink = ad.appPromo ? `<p><a class="button" href="${appStoreUrl}">${esc(appInfo.cta)}</a></p>` : '';
  return `<div class="reward-overlay"><section class="reward-dialog" role="dialog" aria-modal="true" aria-labelledby="reward-title"><h2 id="reward-title">${esc(headline)}</h2><p>${esc(body)}</p>${guide}${appLink}${ad.type==='confirm'?button('begin-reward',t.continue):ad.type==='prompt'?button('show-reward',text('adWatch',{n:ad.n,total:ad.total})):''}<div class="reward-actions">${button('cancel-reward',ad.type==='info'?t.confirm:t.cancel)}</div></section></div>`;
 }
 function printSheet(day){
  if(!day)return '';
  const rows=puzzle.puzzle.map(row=>`<tr>${row.map(digit=>`<td>${digit||''}</td>`).join('')}</tr>`).join('');
  const title=`Smart Sudoku · ${esc(dailyTitle)}`;
  return `<section class="sudoku-print-sheet" data-size="${puzzle.size}"><h2>${title}</h2><p><time datetime="${esc(day)}">${esc(day)}</time> · ${puzzle.size}×${puzzle.size}</p><table aria-label="${title}"><tbody>${rows}</tbody></table><p class="sudoku-print-url">${esc(puzzleLink(puzzle.key))}</p></section>`;
 }
 function dailyProgress(entry,progress) {
  const filled=progress.board.every(row=>row.every(Boolean));
  if(filled&&validateSudoku(progress.board,entry.puzzle).complete)return 'solved';
  const started=progress.board.some((row,r)=>row.some((digit,c)=>digit&&!entry.puzzle[r][c]))
   ||progress.center.some(notes=>notes.length)||progress.corner.some(notes=>notes.length)
   ||progress.colors.some(color=>color!==null);
  return started?'in-progress':'';
 }
 function savedDailyProgress(entry) {
  const saved=read(sharedStorage(entry.key));
  return saved?.key===entry.key?dailyProgress(entry,createSudokuState(entry,saved)):'';
 }
 function recentProgress(){
  return recentDaily.map(({date,puzzle:entry})=>({
   date,entry,status:entry.key===puzzle.key?dailyProgress(entry,state):savedDailyProgress(entry)
  }));
 }
 function homeResumeLinks(){
  if(!homeDaily.length)return '';
  const [label]=progressLabels[locale]||progressLabels.en;
  return '<p class="small">'+homeDaily.map(({day,size,key})=>
   `<a data-home-resume-link href="${esc(puzzleLink(key))}">${esc(label.replace('{date}',day))} · ${size}×${size}</a>`
  ).join(' · ')+'</p>';
 }
 async function loadHomeResume(today){
  const datesBySize=new Map([[6,[]],[9,[]]]);
  try{
   for(let i=0;i<localStorage.length;i++){
    const name=localStorage.key(i);
    if(!name?.startsWith(sharedPrefix))continue;
    const saved=dailyFromKey(name.slice(sharedPrefix.length));
    if(saved&&saved.day<=today)datesBySize.get(saved.size).push(saved.day);
   }
  }catch{return}
  const matches=await Promise.all([...datesBySize].map(async ([size,dates])=>{
   if(!dates.length)return null;
   try{
    const puzzles=await fetchDailyPuzzles(size,abort.signal,dates.reduce((latest,day)=>day>latest?day:latest));
    const day=dates.sort().reverse().find(date=>{
     const entry=puzzles?.[date];
     return isDailyPuzzle(entry,date,size)&&savedDailyProgress(entry)==='in-progress';
    });
    return day?{day,size,key:puzzles[day].key}:null;
   }catch{return null}
  }));
  if(dead||isSharedPuzzle)return;
  homeDaily=matches.filter(Boolean).sort((a,b)=>b.day.localeCompare(a.day)||b.size-a.size);
  const box=root.querySelector('[data-home-daily-resume]');
  if(box){
   box.innerHTML=homeResumeLinks();
   box.hidden=!homeDaily.length;
  }
 }
 function continueDailyLink(day,progress){
  const recent=progress.find(item=>item.date!==day&&item.status==='in-progress');
  if(!recent)return '';
  const [label]=progressLabels[locale]||progressLabels.en;
  return `<p class="small"><a data-resume-daily href="${esc(puzzleLink(recent.entry.key))}">${esc(label.replace('{date}',recent.date))}</a></p>`;
 }
 function recentPuzzleLinks(day,progress){
  if(!day||!progress.length)return '';
  const label=recentLabels[locale]||recentLabels.en;
  const [,started,solved]=progressLabels[locale]||progressLabels.en;
  const links=progress.map(({date,entry,status})=>{
   const description=status==='solved'?solved:status==='in-progress'?started:'';
   return `<a href="${esc(puzzleLink(entry.key))}" data-daily-date="${esc(date)}" data-progress="${status}"${date===day?' aria-current="page"':''}>${esc(date)}${description?` <span>(${esc(description)})</span>`:''}</a>`;
  });
  return `<nav class="small" data-recent-puzzles aria-label="${esc(label)}"><strong>${esc(label)}</strong><p>${links.join(' · ')}</p></nav>`;
 }
 function renderArchive(day){
  if(!day||!archivedDaily.length)return '';
  const first=archivedDaily[0],last=archivedDaily.at(-1);
  const selection=archivedDaily.includes(day)?day:last;
  return `<details class="small"><summary>${esc(archiveTitle)}</summary>
   <form data-daily-archive><label>${esc(archiveDate)} <input type="date" name="puzzleDate" required min="${first}" max="${last}" value="${selection}"></label>
   <button type="submit">${esc(archiveOpen)}</button></form></details>`;
 }
 function render(focus=false){
  if(dead||!state)return;
  const active=document.activeElement,focusWasInside=Boolean(active&&root.contains(active));
  const focusAttribute=focusWasInside?['action','setting','option','digit','colour'].find(key=>/^[A-Za-z0-9-]+$/.test(active.dataset?.[key]||'')):null;
  const focusSelector=focusAttribute?`[data-${focusAttribute}="${active.dataset[focusAttribute]}"]:not([disabled])`:null;
  root.classList.toggle('sudoku-expanded',expanded);
  const n=puzzle.size,br=n===6?2:3,sr=Math.floor(state.selected/n),sc=state.selected%n;
  const selectedValue=state.board[sr][sc];const usage=rewards.usage();
  const practiceDisabled=disabled()||!practiceBank?.length;
  const difficultyLevels=n===9?['easy','medium','hard','expert']:['easy','medium'];
  const currentCells=lesson?.steps?.[step]?.cells||[];
  const activeCells=new Set(currentCells.map(c=>c.row*n+c.col));
  const patternCells=new Set((lesson?.highlights?.pattern||[]).map(c=>c.row*n+c.col));
  const targetCells=new Set((lesson?.highlights?.targets||[]).map(c=>c.row*n+c.col));
  const cells=state.board.map((row,r)=>{
   const rowCells=row.map((value,c)=>{
    const i=r*n+c,highlight=getSudokuHighlights(state,i),given=Boolean(puzzle.puzzle[r][c]);
    const coachCls=targetCells.has(i)?'coach-target':patternCells.has(i)?'coach-pattern':activeCells.has(i)?'coach-cell':'';
    const classes=['s-cell',given?'given':'',highlight.peer?'peer':'',highlight.identical?'identical':'',highlight.matchingNotes?'matching-notes':'',i===state.selected?'selected':'',errors.includes(i)?'error':'',coachCls,c<n-1&&(c+1)%3===0?'box-right':'',r<n-1&&(r+1)%br===0?'box-bottom':''];
    const corner=state.corner[i].map(v=>`<span class="${v===selectedValue?'matching-digit':''}">${v}</span>`).join('');
    const center=state.center[i].map(v=>`<span class="${v===selectedValue?'matching-digit':''}">${v}</span>`).join(' ');
    const style=state.colors[i]===null?'':`--user-colour:${SUDOKU_COLOURS[state.colors[i]]};--annotation-ink:${colourInk[state.colors[i]]};`;
    const label=`${coordinate(r,c)}: ${value||t.empty}${given?', '+t.given:''}${state.corner[i].length?', '+t.corner+': '+state.corner[i].join(', '):''}${state.center[i].length?', '+t.center+': '+state.center[i].join(', '):''}`;
    return `<button type="button" role="gridcell" class="${classes.filter(Boolean).join(' ')}" style="${style}" data-cell="${i}" aria-label="${esc(label)}" aria-readonly="${given}" aria-selected="${i===state.selected}" tabindex="${i===state.selected?0:-1}">${value?`<span class="cell-value">${value}</span>`:`<span class="corner-notes" aria-hidden="true">${corner}</span><span class="center-notes" aria-hidden="true">${center}</span>`}</button>`;
   }).join('');
   return `<div class="sudoku-row" role="row" style="display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:1px;min-width:0">${rowCells}</div>`;
  }).join('');
  const optionsHTML=['autoCancel','coordinates','highlightAreas','highlightIdentical','highlightNotes'].map(k=>`<label><input type="checkbox" data-setting="${k}" ${state.settings[k]?'checked':''}>${esc(t[k])}</label>`).join('');
  const numberPad=state.mode==='color'?SUDOKU_COLOURS.map((color,i)=>`<button type="button" class="colour-choice" data-colour="${i}" ${disabled()?'disabled':''} style="--choice:${color}" aria-label="${esc(t.color)} ${i+1}"><span>${i+1}</span></button>`).join(''):Array.from({length:n},(_,i)=>`<button type="button" data-digit="${i+1}" ${disabled()?'disabled':''}>${i+1}</button>`).join('');
  const day=dailyFromKey(puzzle.key)?.day;
  const dailyProgress=day?recentProgress():[];
  const appInfo=appNudgeLabels[locale]||appNudgeLabels.en;
  const finishActions=boardIsComplete()
   ?`<div class="sudoku-finish-actions" data-finish-actions><strong>${esc(t.solved)}</strong><div class="actions">${button('share-finished',canNativeShare?nativeShareLabel:copyLink,disabled()?'disabled':'')}${!day&&practiceBank?.length?button('new',t.newGame,practiceDisabled?'disabled':''):''}<a class="button light" href="${appStoreUrl}">${esc(appInfo.cta)}</a></div></div>`
   :'';
  const appNudge=`<div class="sudoku-app-nudge"><div><strong>${esc(appInfo.title)}</strong><span>${esc(appInfo.desc)}</span></div><a class="button" href="${appStoreUrl}">${esc(appInfo.cta)}</a></div>`;
  const dailyDiffLabel=t[puzzle.difficulty]||advancedDifficultyLabels[locale]?.[puzzle.difficulty]||puzzle.difficulty;
  root.innerHTML=`${day?`<p class="small" data-daily-puzzle="${esc(day)}">${esc(dailyTitle)} · <time datetime="${esc(day)}">${esc(day)}</time> · ${n}×${n} · ${esc(dailyDiffLabel)} (${esc(dailyZone)})</p>`:''}${continueDailyLink(day,dailyProgress)}${isSharedPuzzle?'':`<div data-home-daily-resume ${homeDaily.length?'':'hidden'}>${homeResumeLinks()}</div>`}<div class="sudoku-workspace"><div class="sudoku-stage-main"><div class="sudoku-top"><label>${esc(t.board)}<select data-option="size" ${practiceDisabled?'disabled':''}>${[6,9].map(size=>`<option value="${size}" ${n===size?'selected':''}>${size}×${size}</option>`).join('')}</select></label><label>${esc(t.difficulty)}<select data-option="difficulty" ${practiceDisabled?'disabled':''}>${difficultyLevels.map(d=>`<option value="${d}" ${puzzle.difficulty===d?'selected':''}>${esc(t[d]||advancedDifficultyLabels[locale][d]||d)}</option>`).join('')}</select></label><span class="game-timer" aria-label="${esc(t.timer)}" data-timer>${timer()}</span>${button('pause',paused?t.resume:t.pause,lesson?'disabled':'')}${button('fullscreen',document.fullscreenElement||expanded?t.exitFullscreen:t.fullscreen)}</div><p class="selected-label">${esc(t.selected)}: ${coordinate(sr,sc)}</p><div class="sudoku-board-wrap ${state.settings.coordinates?'with-coordinates':''}">${state.settings.coordinates?`<div class="col-labels" aria-hidden="true">${Array.from({length:n},(_,i)=>`<span>${i+1}</span>`).join('')}</div><div class="row-labels" aria-hidden="true">${Array.from({length:n},(_,i)=>`<span>${String.fromCharCode(65+i)}</span>`).join('')}</div>`:''}<div class="sudoku-board ${paused?'paused-board':''}" style="--n:${n};grid-template-columns:minmax(0,1fr)" role="grid" aria-label="Sudoku" aria-rowcount="${n}" aria-colcount="${n}">${cells}</div>${paused?`<div class="pause-cover">${button('pause',t.resume)}</div>`:''}</div>${finishActions}</div><div class="sudoku-stage-side"><div class="sudoku-modes" role="group" aria-label="${esc(t.settings)}">${['regular','corner','center','color'].map(mode=>button('mode-'+mode,t[mode],`aria-pressed="${state.mode===mode}" ${disabled()?'disabled':''}`)).join('')}</div><div class="sudoku-pad" aria-label="${esc(state.mode==='color'?t.palette:t.regular)}">${numberPad}</div><div class="sudoku-actions">${button('erase',t.erase,disabled()?'disabled':'')}${button('auto',t.auto,disabled()?'disabled':'')}${button('hint',t.hint,disabled()?'disabled':'')}${button('coach',t.coach,disabled()?'disabled':'')}${button('check',t.check,disabled()?'disabled':'')}</div><div class="sudoku-toolbar">${button('new',t.newGame,practiceDisabled?'disabled':'')}${button('restart',t.reset,disabled()?'disabled':'')}${button('undo',t.undo,!history.length||disabled()?'disabled':'')}${button('redo',t.redo,!future.length||disabled()?'disabled':'')}${button('settings',t.settings,`aria-expanded="${settingsOpen}"`)}${canNativeShare?button('native-share-puzzle',nativeShareLabel,disabled()?'disabled':''):''}${button('share-puzzle',copyLink,disabled()?'disabled':'')}${day&&typeof globalThis.print==='function'?button('print-daily',printLabels[locale]||printLabels.en,disabled()?'disabled':''):''}</div>${shareFallback?`<p><label>${esc(selectLink)} <input data-share-link type="url" readonly value="${esc(puzzleLink(puzzle.key))}"></label></p>`:''}<section class="sudoku-settings" ${settingsOpen?'':'hidden'}>${optionsHTML}</section><p class="usage-line">${esc(text('hintFree',{n:3-usage.freeHints}))} · ${esc(text('coachLeft',{n:2-usage.coach}))}</p><p class="sudoku-message" role="status" aria-live="polite">${esc(message)}</p>${appNudge}<p class="sudoku-intro">${esc(t.intro)}</p><p class="save-note">${esc(t.saved)}</p></div></div>${recentPuzzleLinks(day,dailyProgress)}${renderArchive(day)}${lessonHTML()}${adHTML()}${printSheet(day)}`;
  if(ad)root.querySelector('.reward-dialog [data-sudoku-help-guide], .reward-dialog button')?.focus({preventScroll:true});
  else if(focus)root.querySelector(`[data-cell="${state.selected}"]`)?.focus({preventScroll:true});
  else if(focusWasInside)(focusSelector&&root.querySelector(focusSelector)||root.querySelector(lesson?'[data-action="close-coach"]':`[data-cell="${state.selected}"]`))?.focus({preventScroll:true});
 }
 function openLesson(value){lesson=value;step=0;applied=false;message=value.status==='needs-notes'?t.needsNotes:t.coach;render()}
 function applyLesson(value){
  const result=applySudokuCoachAction(state.board,state.center,value);
  if(!result.applied)return {changed:false,state,reason:'stale'};
  if(value.action?.type==='place')return updateSudokuEntry(state,puzzle,value.action.row*puzzle.size+value.action.col,value.action.value,'regular');
  return {changed:result.applied,state:result.applied?{...copy(state),board:result.board,center:result.notes}:state,reason:result.applied?null:'stale'};
 }
 async function useReward(kind,value){
  const generation=++rewardGeneration;ad={type:'loading',kind};render();
  const result=await rewards.acquire(kind,{onProgress:({n,total})=>{if(!dead&&generation===rewardGeneration){ad={type:'loading',kind,n,total};render()}},onPrompt:({n,total})=>new Promise(resolve=>{if(dead||generation!==rewardGeneration){resolve(false);return}resolvePrompt=resolve;ad={type:'prompt',kind,n,total};render()})});
  if(dead||generation!==rewardGeneration){result.cancel?.();return}
  if(result.status==='cancelled'){ad=null;message=t.adCancelled;render();return}
  if(result.status!=='granted'){message=t[{offline:'adOffline',cancelled:'adCancelled',limit:'coachLimit',unavailable:'adUnavailable',busy:'busy'}[result.status]||'adRetry'];ad={type:'info',message,helpGuide:result.status==='unavailable'};render();return}
  if(kind==='hint'){
   const next=applyLesson(value);if(!next.changed){result.cancel();ad={type:'info',message:t.stale};render();return}
   if(!result.commit()){ad={type:'info',message:t.stale};render();return}
   remember();state=next.state;errors=[];message=t.hintUsed;complete();persist();
  }else{
   // Board selection is allowed while a sheet is open; board edits are not.
   if(!result.commit()){ad={type:'info',message:t.coachLimit};render();return}
   openLesson(value);
  }
  ad=result.fallback?{type:'info',fallback:true,message:t.adFailed}:null;render();
 }
 let rewardInvoker = null;
 function requestHelp(kind){
  errors=wrong();if(errors.length){showMessage('wrong');return}
  const value=analyse();
  if(value.status==='needs-notes'){openLesson(value);return}
  if(value.status!=='hint'){if(value.status==='solved')showMessage('solved');else openLesson(value);return}
  rewardInvoker = kind;
  if(kind==='coach'&&rewards.usage().coach>=2){ad={type:'info',message:t.coachLimit,appPromo:true};render();return}
  if((kind==='hint'&&rewards.usage().freeHints<3)||(kind==='coach'&&rewards.usage().coach<2)){void useReward(kind,value);return}
  if(rewards.adsAvailable===false){ad={type:'info',message:t.adUnavailable,helpGuide:true,appPromo:true};render();return}
  request={kind,value};ad={type:'confirm',kind};render();
 }
 async function sharePuzzle(action){
  const key=puzzle.key,link=puzzleLink(key);
  const day=dailyFromKey(key)?.day;
  const diffText=t[puzzle.difficulty]||advancedDifficultyLabels[locale]?.[puzzle.difficulty]||puzzle.difficulty;
  const isFinished=action==='share-finished'&&boardIsComplete();
  const boxGrid=puzzle.size===6?'🟩🟩🟩\n🟩🟩🟩':'🟩🟩🟩\n🟩🟩🟩\n🟩🟩🟩';
  const summaryText=isFinished
   ?`Smart Sudoku ${puzzle.size}×${puzzle.size}${day?` · ${day}`:` (${diffText})`}\n⏱ ${timer()} · ${t.hint}: ${rewards.usage().freeHints}\n${boxGrid}`
   :(day?`${dailyChallengeText} · ${day}`:challengeText);
  const copyPayload=isFinished?`${summaryText}\n${link}`:link;
  if(action!=='share-puzzle'&&canNativeShare){
   try{
    await navigator.share({title:'Smart Sudoku',text:summaryText,url:link});
    return;
   }catch(error){
    if(error?.name==='AbortError'||dead||puzzle?.key!==key)return;
   }
  }
  let copied=false;
  try{
   await navigator.clipboard.writeText(copyPayload);
   copied=true;
  }catch{}
  if(dead||puzzle?.key!==key)return;
  shareFallback=!copied;
  if(copied)message=copiedLink;
  render();
  if(copied)root.querySelector(`[data-action="${action}"]`)?.focus();
  else{
   const input=root.querySelector('[data-share-link]');
   input?.focus();
   input?.select();
  }
 }
 function dismissReward() {
  if (!ad) return;
  const wasInfo = ad.type === 'info';
  const invoker = rewardInvoker;
  rewardInvoker = null;
  rewardGeneration++;
  resolvePrompt?.(false);
  resolvePrompt = null;
  rewards.cancel();
  ad = null;
  request = null;
  if (!wasInfo) message = t.adCancelled;
  render();
  if (invoker) root.querySelector(`[data-action="${invoker}"]:not([disabled])`)?.focus({preventScroll:true});
 }
 async function onClick(event){
  const target=event.target.closest('button');if(!target||!root.contains(target)||!state)return;
  if (target.dataset.action === 'cancel-reward') { dismissReward(); return; }
  if(target.dataset.action==='show-reward'){const resolve=resolvePrompt;resolvePrompt=null;ad={type:'loading'};render();resolve?.(true);return}
  if(target.dataset.action==='begin-reward'){const next=request;request=null;if(next)void useReward(next.kind,next.value);return}
  if(ad||rewards.busy)return;
  if(target.dataset.cell!==undefined){if(paused)return;state.selected=Number(target.dataset.cell);render(true);persist();return}
  const name=target.dataset.action;
  if(name==='close-coach'){lesson=null;render();return}
  if(name==='previous'||name==='next'){step=Math.max(0,Math.min((lesson?.steps.length||1)-1,step+(name==='next'?1:-1)));render();return}
  if(name==='guide-auto'){remember();state=autoPencilState(state,puzzle);lesson=null;message=t.noteAutoDone;render();persist();return}
  if(name==='apply'&&lesson&&!applied){const result=applyLesson(lesson);if(result.changed){remember();state=result.state;applied=true;message=t.coachApplied;complete();persist();render()}else showMessage('stale');return}
  if(name==='settings'){settingsOpen=!settingsOpen;render();return}
  if(name==='pause'&&!lesson){paused=!paused;render();return}
  if(name==='fullscreen'){if(document.fullscreenElement){try{await document.exitFullscreen()}catch{}expanded=false}else if(expanded)expanded=false;else if(typeof root.requestFullscreen==='function'){try{await root.requestFullscreen()}catch{expanded=true}}else expanded=true;render();return}
  if(disabled())return;
  if(name==='print-daily'){if(dailyKey.test(puzzle.key)&&typeof globalThis.print==='function')globalThis.print();return}
  if(name==='share-puzzle'||name==='native-share-puzzle'||name==='share-finished'){await sharePuzzle(name);return}
  if(target.dataset.digit){mutate(updateSudokuEntry(state,puzzle,state.selected,Number(target.dataset.digit)));return}
  if(target.dataset.colour!==undefined){remember();state=setSudokuColor(state,state.selected,Number(target.dataset.colour));render(true);persist();return}
  if(name?.startsWith('mode-')){state.mode=name.slice(5);render();persist();return}
  if(name==='erase'){mutate(eraseSudokuEntry(state,puzzle,state.selected));return}
  if(name==='auto'){if(wrong().length){errors=wrong();showMessage('notesWarning')}else{remember();state=autoPencilState(state,puzzle);message=t.noteAutoDone;render();persist()}return}
  if(name==='hint'||name==='coach'){requestHelp(name);return}
  if(name==='check'){errors=wrong();message=errors.length?t.wrong:t.correct;complete();render();return}
  if(name==='undo'&&history.length){future.push(copy(state));state=history.pop();errors=[];render();persist();return}
  if(name==='redo'&&future.length){history.push(copy(state));state=future.pop();errors=[];render();persist();return}
  if(name==='new'){if(practiceBank?.length&&confirm(t.newConfirm))choose(puzzle.size,puzzle.difficulty,true,null,true);return}
  if(name==='restart'&&confirm(t.resetConfirm)){remember();state=createBoardState();errors=[];elapsed=0;celebrated=false;render();persist()}
 }
 function onArchiveSubmit(event){
  if(!event.target.matches('form[data-daily-archive]'))return;
  event.preventDefault();
  if(dead||!state||ad||disabled())return;
  const field=event.target.elements.namedItem('puzzleDate');
  const day=field.value;
  if(!archivedDaily.includes(day)){
   field.setCustomValidity(archiveUnavailable);
   field.reportValidity();
   return;
  }
  location.assign(puzzleLink(keyForDay(day,puzzle.size)));
 }
 function onChange(event){
  if(event.target.name==='puzzleDate'&&event.target.form?.matches('form[data-daily-archive]')){
   event.target.setCustomValidity('');
   return;
  }
  if(!state||ad)return;const setting=event.target.dataset.setting;
  if(setting){state.settings[setting]=event.target.checked;render();persist();return}
  if(disabled()||!practiceBank?.length)return;
  if(event.target.dataset.option==='size'){
   const size=Number(event.target.value);
   const difficulty=bank.some(entry=>entry.size===size&&entry.difficulty===puzzle.difficulty)?puzzle.difficulty:'easy';
   choose(size,difficulty,false,null,true);
  }
  if(event.target.dataset.option==='difficulty')choose(puzzle.size,event.target.value,false,null,true);
 }
 function onKey(event){
  if (ad) {
   if (event.key === 'Escape') {
    event.preventDefault();
    dismissReward();
   } else if (event.key === 'Tab') {
    const dialog = root.querySelector('.reward-dialog');
    const controls = [...dialog.querySelectorAll('a[href], button:not([disabled])')];
    const nextBoundary = event.shiftKey ? controls.at(-1) : controls[0];
    const currentBoundary = event.shiftKey ? controls[0] : controls.at(-1);
    const active = dialog.ownerDocument.activeElement;
    if (active === currentBoundary || !dialog.contains(active)) {
     event.preventDefault();
     nextBoundary?.focus();
    }
   }
   return;
  }
  if(!state||paused||event.ctrlKey||event.metaKey||event.altKey||event.target.dataset?.cell===undefined)return;
  const n=puzzle.size,r=Math.floor(state.selected/n),c=state.selected%n,arrows={ArrowLeft:[r,Math.max(0,c-1)],ArrowRight:[r,Math.min(n-1,c+1)],ArrowUp:[Math.max(0,r-1),c],ArrowDown:[Math.min(n-1,r+1),c]};
  if(arrows[event.key]){event.preventDefault();const [rr,cc]=arrows[event.key];state.selected=rr*n+cc;render(true);persist();return}
  if(disabled())return;
  if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();mutate(eraseSudokuEntry(state,puzzle,state.selected))}
  if(/^[1-9]$/.test(event.key)&&Number(event.key)<=n){event.preventDefault();if(state.mode==='color'){const colour=Number(event.key)-1;if(colour<SUDOKU_COLOURS.length){remember();state=setSudokuColor(state,state.selected,colour);render(true);persist()}}else mutate(updateSudokuEntry(state,puzzle,state.selected,Number(event.key)))}
 }
 const ownerDocument=root.ownerDocument;
 const onFullscreenChange=()=>render();
 ownerDocument.addEventListener('fullscreenchange',onFullscreenChange);
 root.addEventListener('click',onClick);root.addEventListener('change',onChange);root.addEventListener('keydown',onKey);root.addEventListener('submit',onArchiveSubmit);
 const interval=setInterval(()=>{if(dead||!state||paused||lesson||ad||document.hidden)return;elapsed++;const timerNode=root.querySelector('[data-timer]');if(timerNode)timerNode.textContent=timer();if(elapsed%10===0)persist()},1000);
 root.textContent=t.loading;
 const timeout=setTimeout(()=>abort.abort(),12000);
 const today=localPuzzleDay();
 let dailyRequest=requestedDaily(today);
 if(!dailyRequest&&options.defaultDaily==='9'&&!new URL(location.href).searchParams.has('puzzle')){dailyRequest={day:today,size:9};}
 function openShared(shared){
  isSharedPuzzle=true;
  const saved=read(sharedStorage(shared.key));
  choose(shared.size,shared.difficulty,false,saved?.key===shared.key?saved:{key:shared.key});
 }
 let openedDaily=null;
 const starter=fetch(new URL('../data/numbers/starter.json?v=20261222-app-bank',import.meta.url),{signal:abort.signal})
  .then(response=>{
   if(!response.ok)throw Error('load');
   return response.json();
  })
  .then(data=>Array.isArray(data.sudoku)?data.sudoku:null)
  .catch(()=>null)
  .then(puzzles=>{
   if(dead||!puzzles)return;
   practiceBank=puzzles;
   if(!openedDaily)return;
   bank=[...practiceBank,openedDaily];
   // Keep the in-progress date selection and focused control on the daily board.
   const disablePractice=disabled()||!practiceBank.length;
   for(const control of root.querySelectorAll('[data-option="size"],[data-option="difficulty"],[data-action="new"]')){
    control.disabled=disablePractice;
   }
  });
 const dailyBank=dailyRequest?loadDaily(dailyRequest,today,abort.signal).catch(()=>null):Promise.resolve(null);
 const ready=dailyBank.then(async loaded=>{
  if(dead)return;
  if(loaded){
   openedDaily=loaded.puzzle;
   recentDaily=loaded.recent;
   archivedDaily=loaded.archived;
   bank=[...(practiceBank||[]),openedDaily];
   openShared(openedDaily);
   return;
  }
  await starter;
  if(dead)return;
  if(!practiceBank?.length)throw new Error('Starter puzzles unavailable');
  bank=practiceBank;
  const shared=requestedPuzzle(bank);
  if(shared){openShared(shared);return;}
  const saved=read(storageKey)||read('smartpuzzles:web:sudoku:v1');
  const existing=saved&&bank.find(p=>p.key===saved.key);
  const wantSize=[6,9].includes(Number(options.defaultSize))?Number(options.defaultSize):0;
  const wantDiff=['easy','medium','hard','expert'].includes(options.defaultDifficulty)?options.defaultDifficulty:'';
  if(wantSize){choose(wantSize,wantDiff||'easy',false,existing?.size===wantSize?saved:null);}
  else if(wantDiff){choose(9,wantDiff,false,existing?.size===9&&existing?.difficulty===wantDiff?saved:null);}
  else{choose(existing?.size||9,existing?.difficulty||'medium',false,existing?saved:null);}
  if(dailyRequest){message=dailyUnavailable;render()}
  else void loadHomeResume(today);
 }).catch(()=>{
  abort.abort();
  if(!dead){
   root.innerHTML=`<p>${esc(t.loadError)}</p>${button('reload',t.retry)}`;
   root.querySelector('button').addEventListener('click',()=>location.reload(),{once:true});
  }
 });
 void Promise.allSettled([starter,ready]).then(()=>clearTimeout(timeout));
 return {ready,destroy(){dead=true;root.classList.remove('sudoku-expanded');persist();resolvePrompt?.(false);rewards.cancel();abort.abort();clearTimeout(timeout);clearInterval(interval);ownerDocument.removeEventListener('fullscreenchange',onFullscreenChange);root.removeEventListener('click',onClick);root.removeEventListener('change',onChange);root.removeEventListener('keydown',onKey);root.removeEventListener('submit',onArchiveSubmit)}};
}
