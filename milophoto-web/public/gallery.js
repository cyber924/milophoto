import {sendPhotoFinal,resultText} from './factory-save.js';
const grid=document.querySelector('#gallery-grid'), dialog=document.querySelector('#comparison'), filters=[...document.querySelectorAll('[data-filter]')];
const count=document.querySelector('#count'),summary=document.querySelector('#summary');
const el=(tag,txt,cls)=>{const n=document.createElement(tag); if(txt!=null)n.textContent=txt; if(cls)n.className=cls; return n;};
const data=await fetch('/gallery/manifest.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error('gallery missing');return r.json()}).catch(()=>null);
if(!data){grid.replaceChildren(el('p','갤러리를 불러오지 못했습니다. 새로고침해 주세요.','loading'));}
else {
 const results=data.results; let current='all';
 const message=document.querySelector('#factory-save-status');let saved=0,working=false;
 function factoryButton(items,label='이미지팩토리로 저장'){const b=el('button',label,'btn factory-save');b.type='button';b.onclick=async()=>{if(working)return;working=true;document.querySelectorAll('.factory-save').forEach(x=>x.disabled=true);try{const rows=items.map(item=>({src:item.image,title:item.title,category:item.category==='fashion'?'패션 화보':item.category==='product'?'상품 광고':'기타',series:items.length===4?data.series.title:'',shot:item.title,engine:item.version===2?'native-v2':'editor-export'}));const r=await sendPhotoFinal(rows,m=>message.textContent=m);message.textContent=resultText(r);saved+=r.saved||0;summary.querySelectorAll('strong')[3].textContent=saved; }catch(e){message.textContent=e.message;}finally{working=false;document.querySelectorAll('.factory-save').forEach(x=>x.disabled=false);}};return b;}
 const values=[results.length,results.filter(x=>x.restored).length,results.filter(x=>x.category!=='technical'&&x.originalPreserved===true).length,0];
 summary.querySelectorAll('strong').forEach((n,i)=>n.textContent=values[i]);
 function picture(src,alt,cls=''){const im=el('img');im.src=src;im.alt=alt;im.loading='lazy';if(cls)im.className=cls;return im;}
 function link(label,src,download=false){let a=el('a',label,'btn secondary');a.href=src;if(download)a.download='';return a;}
 function detail(item){
  document.querySelector('#detail-title').textContent=item.title;
  document.querySelector('#detail-description').textContent=item.description;
  const visuals=document.querySelector('#detail-visuals');visuals.replaceChildren();visuals.classList.remove('series-full');visuals.classList.toggle('v2-compare',item.version===2);
  for(const view of [{label:'실제 합성 결과',src:item.image},...(item.sources||[])]){
   const fig=el('figure');fig.append(picture(view.src,view.label,view.transparent?'transparent':''),el('figcaption',view.label));visuals.append(fig);
  }
  const layers=document.querySelector('#detail-layers');layers.replaceChildren();for(const l of item.layers){const li=el('li');li.append(el('span',null,'layer-icon'),document.createTextNode(l));layers.append(li);}
  const checks=document.querySelector('#detail-checks');checks.replaceChildren();for(const [k,v] of Object.entries(item.checks)){checks.append(el('dt',k),el('dd',String(v)));}
  const links=document.querySelector('#detail-links');links.replaceChildren(factoryButton([item]),link('합성 결과 다운로드',item.image,true));if(item.recipe)links.append(link('실제 검증 기록',item.recipe));if(item.psd)links.append(link('PSD 다운로드',item.psd,true));
  dialog.showModal();
 }
 function render(){grid.replaceChildren();const visible=results.filter(x=>current==='all'||(current==='v2'?x.version===2:x.category===current));count.textContent='검색 '+visible.length+'장 / 전체 '+results.length+'장';
  for(const item of visible){const card=el('article',null,'result-card'),button=el('button',null,'result-image');button.type='button';button.setAttribute('aria-label',item.title+' 확대 및 비교');button.append(picture(item.image,item.title),el('span',item.version===2?'정밀 합성 V2':item.category==='fashion'?'패션 화보':item.category==='product'?'제품 광고':'기능 검증','result-tag'));button.onclick=()=>detail(item);
   const body=el('div',null,'result-content');body.append(el('h2',item.title),el('p',item.description));const meta=el('div',null,'result-meta');meta.append(el('span',item.layerCount+'개 레이어'));if(item.restored)meta.append(el('span','PSD 복원 확인'));if(item.originalPreserved===true)meta.append(el('span','원본 보존 확인'));body.append(meta);const actions=el('div',null,'result-actions');const inspect=el('button','레이어 비교','btn');inspect.type='button';inspect.onclick=()=>detail(item);actions.append(inspect,factoryButton([item]),link('이미지 다운로드',item.image,true));body.append(actions);card.append(button,body);grid.append(card);}
  if(!visible.length)grid.append(el('p','해당 테스트 결과가 없습니다.','loading'));
 }
 filters.forEach(b=>b.addEventListener('click',()=>{current=b.dataset.filter;filters.forEach(f=>{f.classList.toggle('selected',f===b);f.setAttribute('aria-pressed',String(f===b));});render();}));
 if(data.series){
    const feature=document.querySelector('#series-feature');feature.hidden=false;
    const preview=el('button',null,'series-image');preview.type='button';preview.setAttribute('aria-label','호텔 로비 4컷 확대');preview.append(picture(data.series.image,data.series.title));
    const copy=el('div',null,'series-copy');copy.append(el('span','정밀 합성 V2','series-kicker'),el('h2',data.series.title),el('p',data.series.description));
    const buttons=el('div',null,'series-buttons');for(const id of data.series.ids){const item=results.find(x=>x.id===id);if(!item)continue;const b=el('button',item.title,'btn secondary');b.type='button';b.onclick=()=>detail(item);buttons.append(b);} copy.append(buttons);
    const actions=el('div',null,'actions');actions.append(factoryButton(data.series.ids.map(id=>results.find(x=>x.id===id)).filter(Boolean),'4컷 이미지팩토리로 저장'),link('4컷 전체 이미지 다운로드',data.series.image,true),link('시리즈 검증 기록',data.series.proof));copy.append(actions);
    preview.onclick=()=>{const seriesItem={title:data.series.title,description:data.series.description,image:data.series.image,sources:[],layers:data.series.ids.map(id=>results.find(x=>x.id===id).title),checks:{'제작 방식':'PhotoCraft 실제 엔진 합성','원본 보존':'각 컷 스마트 오브젝트 SHA 일치','컷 구성':'4개 원본 자세·말풍선 없음'},recipe:data.series.proof};detail(seriesItem);document.querySelector('#detail-visuals').classList.add('series-full');};
    feature.append(preview,copy);
 }
 document.querySelector('#close-dialog').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 render();
}
