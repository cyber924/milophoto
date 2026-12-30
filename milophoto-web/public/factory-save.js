const FACTORY='https://imagefactory-nine.vercel.app',PROTOCOL='milo-photo-final-v1',MAX=15*1024*1024,MAX_DIM=4096;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
const pngSignature=async b=>{const a=new Uint8Array(await b.slice(0,8).arrayBuffer());return a.length===8&&[137,80,78,71,13,10,26,10].every((x,i)=>a[i]===x);};
export async function completedPNG(blob){
 if(!(blob instanceof Blob)||!blob.size||blob.size>MAX)throw Error('이미지 하나당 15MB 이하만 전송할 수 있습니다.');
 const isPNG=await pngSignature(blob),im=await createImageBitmap(blob);
 try{
  if(!im.width||!im.height||im.width>MAX_DIM||im.height>MAX_DIM)throw Error('이미지는 최대 4096×4096입니다.');
  if(isPNG)return blob.type==='image/png'?blob:new Blob([blob],{type:'image/png'});
  const c=Object.assign(document.createElement('canvas'),{width:im.width,height:im.height});c.getContext('2d').drawImage(im,0,0);
  const png=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG 변환 실패')),'image/png'));
  if(png.size>MAX)throw Error('완성 PNG가 15MB를 초과합니다.');return png;
 }finally{im.close?.();}
}
let active=false;
export function sendPhotoFinal(items,onStatus=()=>{}){
 if(active){onStatus('이미 다른 이미지가 저장 중입니다.');return Promise.reject(Error('저장 진행 중'));}
 if(!Array.isArray(items)||!items.length||items.length>12)return Promise.reject(Error('완성 이미지 1~12장을 선택하세요.'));
 const nonce=crypto.randomUUID(),popup=window.open(FACTORY+'/workspace?view=market#milophoto-send='+nonce,'milo-photo-save-'+nonce);
 if(!popup)return Promise.reject(Error('팝업 차단을 해제하고 다시 눌러 주세요.'));
 active=true;onStatus('이미지팩토리 연결 및 완성 PNG 준비 중…');
 return new Promise((resolve,reject)=>{
  let payload=null,ready=false,sent=false,closed=false,helloTimer,timeout;
  const post=(type,extra={})=>popup.postMessage({protocol:PROTOCOL,nonce,type,...extra},FACTORY);
  const cleanup=()=>{closed=true;active=false;clearInterval(helloTimer);clearTimeout(timeout);window.removeEventListener('message',listener);};
  const fail=e=>{if(closed)return;cleanup();reject(e instanceof Error?e:Error(String(e)));};
  const offer=()=>{if(ready&&payload&&!sent&&!closed){sent=true;post('offer',{items:payload});onStatus('완성 PNG 전달 완료 · Firebase 실제 저장 확인 중…');}};
  const listener=e=>{
   if(e.origin!==FACTORY||e.source!==popup||e.data?.protocol!==PROTOCOL||e.data?.nonce!==nonce)return;
   const d=e.data;
   if(d.type==='ready'){ready=true;offer();}
   else if(d.type==='waiting'||d.type==='progress')onStatus(String(d.message||'저장 확인 중…'));
   else if(d.type==='result'){
    const all=payload?.length||items.length;
    if(!Number.isInteger(d.verified)||d.verified<0||d.verified>all||d.total!==all){fail(Error('저장 응답 정보 불일치'));return;}
    cleanup();resolve(d);
   }
  };
  window.addEventListener('message',listener);
  helloTimer=setInterval(()=>{if(popup.closed){fail(Error('이미지팩토리 창을 닫았습니다. 다시 저장해 주세요.'));return;}if(!sent)post('hello');},1200);
  timeout=setTimeout(()=>fail(Error('저장 확인 시간이 초과되었습니다. 이미지팩토리 로그인·Storage를 확인하고 다시 눌러 주세요.')),8*60*1000);
  Promise.all(items.map(async item=>{
   const original=item.blob||(await fetch(item.src,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('합성 결과를 불러오지 못했습니다.');return r.blob();}));
   const blob=await completedPNG(original);
   return {blob,sha256:await digest(blob),title:item.title,category:item.category,series:item.series,shot:item.shot,engine:item.engine};
  })).then(rows=>{if(closed)return;if(rows.reduce((n,r)=>n+r.blob.size,0)>60*1024*1024)throw Error('한 번에 최대 60MB를 전송할 수 있습니다.');payload=rows;offer();post('hello');}).catch(fail);
 });
}
export function resultText(r){return r.verified===r.total?'Firebase 저장 확인 '+r.verified+'/'+r.total+'장'+(r.duplicates?' · 기존 중복 '+r.duplicates+'장':''):'Firebase 확인 '+r.verified+'/'+r.total+'장 · '+(r.message||'실패 항목 재시도 필요');}
