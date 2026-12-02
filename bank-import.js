/* Original CSV is supplied on-device. No question or correct-answer data is embedded. */
(function(root){
  'use strict';
  const EXPECTED_SHA='e30defb7e48bd11c88926f333614afa6cde174587afa32f18492617b3148f7e5';
  const REFERENCE=/以上|以下各|上述|上列|上項|同上|同下|前述|前項|前者|後者|前面|後面|前幾|前[一二三四兩1234]|後[一二三四兩1234]項|皆是|皆非|都是|都不是|均是|均非|皆正確|皆錯誤|均正確|均錯誤|全都|全部正確|全部錯誤|全選|全對|全錯|不全對|皆符合|均符合|皆不|均不|兩者|三者|四者|二者|兩項|三項|四項|選項|選答|答案[為是]|答案.{0,4}[ABCD]|其餘|其他各|其他項|上述各|各項皆|各項均|順序|次序|依序|排序|先後|次第|位置|第\s*[一二三四兩1234]\s*[項個題點]|[一二三四1234]\s*[、與和及或+＋]\s*[一二三四1234]|項[一二三四1234]|[①②③④❶❷❸❹ⅠⅡⅢⅣ]|\([1-4一二三四]\)|(^|[^A-Za-z0-9])[A-Da-d](?=$|[^A-Za-z0-9])|[甲乙丙丁]|是非題|皆|均|都/i;
  const OPTION_REF=/^(?:[1-4一二三四][.、．:：]|[甲乙丙丁][、.．])|(?:[一二三四1234]項|[1-4]及[1-4])|^(?:正確|錯誤|是|否)$/;
  const length=s=>Array.from(s).length;
  function locked(stem,opts){
    if([stem,...opts].some(s=>REFERENCE.test(s.normalize('NFKC'))))return true;
    if(opts.some(s=>OPTION_REF.test(s.normalize('NFKC'))))return true;
    if(opts.some(s=>/全部|全為|其他|任一|其一|其中|兩個|二個|各個|第[一二三四1234]個|最後一|第一個|上方|下方|[1-4][)）]/.test(s)))return true;
    if(opts.some(s=>/(^|[^A-Za-z])[A-Da-d]{2,4}(?=$|[^A-Za-z])/.test(s.normalize('NFKC'))))return true;
    if(length(opts[3])>Math.max(10,2*Math.max(...opts.slice(0,3).map(length))))return true;
    return !/[？?]$/.test(stem);
  }
  function parseCSV(text){const rows=[];let row=[],field='',quoted=false,closed=false;const endField=()=>{row.push(field);field='';closed=false;};const endRow=()=>{endField();rows.push(row);row=[];};
    for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
      if(c==='"'&&!field&&!closed){quoted=true;continue;}if(c===','){endField();continue;}if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();continue;}if(closed||c==='"')throw Error('CSV 格式異常');field+=c;}
    if(quoted)throw Error('CSV 引號未結束');if(row.length||field||closed)endRow();return rows;
  }
  async function importBank(bytes){if(!(bytes instanceof Uint8Array))bytes=new Uint8Array(bytes);if(bytes.byteLength>2*1024*1024||bytes.byteLength===0)throw Error('不符合題庫檔案大小');if(!root.crypto?.subtle)throw Error('請使用 HTTPS 網址開啟，才能安全驗證題庫。');
    const sha=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');if(sha!==EXPECTED_SHA)throw Error('此檔案不是目前支援的學校原始 CSV 版本（2,583 題）。請選擇未經 Excel 另存或修改的原始 questions.csv。');
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes),rows=parseCSV(text);
    if(JSON.stringify(rows.shift())!==JSON.stringify(['序號','課程名稱','題目','時數','答案']))throw Error('CSV 欄位不符');
    const questions=[],ids=new Set(),subjects=new Set();for(const row of rows){if(row.length!==5)throw Error('題庫欄位不完整');const [id,subject,raw,hours,answer]=row;const marks=raw.match(/\([A-D]\)/g)||[];if(marks.join('')!=='(A)(B)(C)(D)'||!id||!subject||ids.has(id)||!['A','B','C','D'].includes(answer))throw Error('題庫內容不完整');
      const [stem,...opts]=raw.split(/\([A-D]\)/).map(s=>s.trim());if(!stem||opts.length!==4||opts.some(s=>!s)||new Set(opts).size!==4)throw Error('選項內容不完整');ids.add(id);subjects.add(subject);questions.push([id,subject,stem,opts,'ABCD'.indexOf(answer),locked(stem,opts)]);
    }
    if(questions.length!==2583||subjects.size!==17||questions.filter(q=>q[5]).length!==1319)throw Error('題庫資料統計不符');return {version:sha,questions};
  }
  const api={importBank,parseCSV,EXPECTED_SHA};root.PrivateBank=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
