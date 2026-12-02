/* Pure state engine. Answers always use the original option index, never the displayed letter. */
(function(root){
  'use strict';
  const bank=root.QUALITY_BANK, Q=bank.questions, byId=new Map(Q.map(q=>[q[0],q]));
  const subjects=[...new Set(Q.map(q=>q[1]))];
  const ORDER=[0,1,2,3], MODES=['practice','subject','wrong','exam'];
  const isInt=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
  const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const answerValid=a=>a===null||ORDER.includes(a);
  const shuffle=(a,rng=Math.random)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const fresh=()=>({schema:2,bank:bank.version,settings:{questions:true,options:true,theme:'system'},stats:{},exams:[],session:null,lastResult:null});
  const question=id=>byId.get(id);
  const pool=(state,mode,subject='',includeFamiliar=false)=>Q.filter(q=>(!subject||q[1]===subject)&&(mode!=='wrong'||((state.stats[q[0]]?.wrong>0||state.stats[q[0]]?.missed>0)&&(includeFamiliar||!state.stats[q[0]].familiar))));
  function createSession(state,mode,subject,count,includeFamiliar=false,now=Date.now(),rng=Math.random){
    if(!MODES.includes(mode))throw Error('無效模式');
    if(mode==='exam'){subject='';count=100;}
    if(subject&&!subjects.includes(subject))throw Error('無效科目');
    let p=pool(state,mode,subject,includeFamiliar);if(!p.length)throw Error('目前沒有符合條件的題目');
    if(count==='all')count=p.length;
    if(!isInt(count,1)||count>p.length)throw Error(`請輸入 1 到 ${p.length} 題`);
    if(state.settings.questions)p=shuffle(p,rng);
    p=p.slice(0,count);
    return {mode,subject,ids:p.map(q=>q[0]),orders:p.map(q=>state.settings.options&&!q[5]?shuffle(ORDER,rng):[...ORDER]),answers:Array(count).fill(null),pos:0,started:now,deadline:mode==='exam'?now+5400000:null};
  }
  function record(state,id,answer){
    const q=question(id), entry=state.stats[id]||{attempts:0,correct:0,wrong:0,missed:0,familiar:false};
    if(answer===null){entry.missed++;entry.familiar=false;}else{entry.attempts++;if(answer===q[4])entry.correct++;else{entry.wrong++;entry.familiar=false;}}
    state.stats[id]=entry;
  }
  function answer(state,pos,original,now=Date.now()){
    const s=state.session;if(!s||!isInt(pos)||pos>=s.ids.length||!ORDER.includes(original))return false;
    if(s.mode==='exam'&&now>=s.deadline){finish(state,now);return false;}
    if(s.mode!=='exam'&&s.answers[pos]!==null)return false;
    s.answers[pos]=original;
    if(s.mode!=='exam')record(state,s.ids[pos],original);
    return true;
  }
  function summary(s){const answered=s.answers.filter(a=>a!==null).length,correct=s.ids.reduce((n,id,i)=>n+(s.answers[i]===question(id)[4]?1:0),0);return {total:s.ids.length,answered,correct,wrong:answered-correct,unanswered:s.ids.length-answered};}
  function finish(state,now=Date.now()){
    const s=state.session;if(!s)return null;
    const score=summary(s),exam=s.mode==='exam';
    if(exam){s.ids.forEach((id,i)=>record(state,id,s.answers[i]));state.exams.push({date:now,correct:score.correct,total:score.total,unanswered:score.unanswered});}
    const result={mode:s.mode,ids:[...s.ids],orders:s.orders.map(x=>[...x]),answers:[...s.answers],date:now};
    state.lastResult=result;state.session=null;return result;
  }
  function statistics(state,subject=''){
    const p=Q.filter(q=>!subject||subject===q[1]);let attempts=0,correct=0,wrong=0,missed=0,seen=0,familiar=0,wrongCount=0;
    for(const q of p){const e=state.stats[q[0]];if(!e)continue;attempts+=e.attempts;correct+=e.correct;wrong+=e.wrong;missed+=e.missed;if(e.attempts)seen++;if(e.wrong||e.missed){wrongCount++;if(e.familiar)familiar++;}}
    return {total:p.length,attempts,correct,wrong,missed,seen,unseen:p.length-seen,familiar,wrongCount};
  }
  function validOrder(order,q){return Array.isArray(order)&&order.length===4&&new Set(order).size===4&&order.every(x=>ORDER.includes(x))&&(!q[5]||order.every((x,i)=>x===i));}
  function validateQuiz(s,active){
    if(!isObject(s)||!MODES.includes(s.mode)||!Array.isArray(s.ids)||!s.ids.length||s.ids.length>Q.length||new Set(s.ids).size!==s.ids.length||!s.ids.every(id=>byId.has(id))||!Array.isArray(s.orders)||!Array.isArray(s.answers)||s.orders.length!==s.ids.length||s.answers.length!==s.ids.length||!s.answers.every(answerValid)||!s.orders.every((o,i)=>validOrder(o,question(s.ids[i]))))return false;
    if(s.mode==='exam'&&s.ids.length!==100)return false;
    if(active){if(!isInt(s.pos)||s.pos>=s.ids.length||!isInt(s.started,1)||typeof s.subject!=='string'||(s.subject&&!subjects.includes(s.subject))||!s.ids.every(id=>!s.subject||question(id)[1]===s.subject))return false;if(s.mode==='exam'?(s.subject!==''||s.deadline!==s.started+5400000):s.deadline!==null)return false;}
    else if(!isInt(s.date,1))return false;
    return true;
  }
  function validateState(state){
    if(!isObject(state)||state.schema!==2||state.bank!==bank.version||!isObject(state.settings)||typeof state.settings.questions!=='boolean'||typeof state.settings.options!=='boolean'||!['system','light','dark'].includes(state.settings.theme)||!isObject(state.stats)||!Array.isArray(state.exams))throw Error('備份格式或題庫版本不符');
    for(const [id,e] of Object.entries(state.stats)){if(!byId.has(id)||!isObject(e)||!isInt(e.attempts)||!isInt(e.correct)||!isInt(e.wrong)||!isInt(e.missed)||e.attempts+e.missed===0||e.correct+e.wrong!==e.attempts||typeof e.familiar!=='boolean'||(e.familiar&&!e.wrong&&!e.missed))throw Error('學習紀錄包含無效資料');}
    for(const e of state.exams){if(!isObject(e)||!isInt(e.date,1)||e.total!==100||!isInt(e.correct)||!isInt(e.unanswered)||e.correct+e.unanswered>100)throw Error('模擬考紀錄無效');}
    if(state.session!==null&&!validateQuiz(state.session,true))throw Error('練習進度無效');
    if(state.lastResult!==null&&!validateQuiz(state.lastResult,false))throw Error('上次結果無效');
    return state;
  }
  const engine={Q,bank,subjects,ORDER,question,pool,shuffle,fresh,createSession,record,answer,summary,finish,statistics,validateState};
  root.Quality=engine;if(typeof module!=='undefined')module.exports=engine;
})(globalThis);
