/* The raw school CSV is kept solely in browser storage and never sent anywhere. */
(() => {
  'use strict';
  const KEY='quality-private-csv-v2.1',screen=document.getElementById('screen'),status=document.getElementById('offline');
  const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  function toBase64(bytes){const chunks=[];for(let i=0;i<bytes.length;i+=32768)chunks.push(String.fromCharCode(...bytes.subarray(i,i+32768)));return btoa(chunks.join(''));}
  const fromBase64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('無法載入練習程式，請確認網路或離線快取'));document.head.append(s);});}
  async function launch(bank){globalThis.QUALITY_BANK=bank;await script('./core.js');await script('./app.js');}
  function form(message=''){screen.replaceChildren();const title=el('h1','首次使用：匯入學校題庫');const d=el('section');d.className='card';const p=el('p','本網站只提供練習程式，不包含學校題目或答案。請選取你個人合法取得的原始 questions.csv（2,583 題、17 科）。題庫及作答紀錄只保留在這個裝置，不會上傳。');const n=el('p',message);n.className='muted';n.setAttribute('role','status');const input=el('input');input.type='file';input.accept='.csv,text/csv,application/vnd.ms-excel';input.className='file-input';input.id='bank-file';const label=el('label','選擇原始 CSV 檔案');label.className='field';label.append(input);const b=el('button','驗證並匯入題庫');b.className='primary full';b.id='bank-import';b.onclick=async()=>{const f=input.files?.[0];if(!f){n.textContent='請先選擇 CSV 檔案。';return;}b.disabled=true;n.textContent='正在驗證原始題庫…';try{const bytes=new Uint8Array(await f.arrayBuffer()),bank=await PrivateBank.importBank(bytes);localStorage.setItem(KEY,toBase64(bytes));n.textContent='已驗證 2,583 題、17 科，正在開啟練習系統…';await launch(bank);}catch(e){n.textContent='匯入失敗：'+e.message;b.disabled=false;}};d.append(p,label,b,n,el('hr'),el('p','iPhone：先在 Safari 加入主畫面，再從主畫面圖示開啟，於獨立 App 內匯入。首次成功匯入且顯示「離線可用」後，請在飛航模式下重新開啟並測試。Android 可使用 Chrome 安裝網頁應用程式。'));screen.append(title,d);}
  if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{status.textContent='離線可用';}).catch(()=>{status.textContent='離線快取未完成';});else status.textContent='請使用 HTTPS';
  (async()=>{try{const saved=localStorage.getItem(KEY);if(!saved){form();return;}const bank=await PrivateBank.importBank(fromBase64(saved));await launch(bank);}catch(e){form('無法恢復題庫，請重新匯入同一版本。學習紀錄未清除。'+e.message);}})();
})();
