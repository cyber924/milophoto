// Wrapper only: observe PNG/JPEG/WebP downloads explicitly requested in the official editor.
// The WASM engine is unchanged. No upload occurs until the user clicks the transfer button.
import {sendPhotoFinal,resultText} from './factory-save.js';
let latest=null;const recent=new Map(),nativeCreate=URL.createObjectURL,nativeRevoke=URL.revokeObjectURL,nativeClick=HTMLAnchorElement.prototype.click;
let filename='';const isImageName=n=>/\.(png|jpe?g|webp)$/i.test(n||'');
function select(blob,name){latest=blob;filename=name;refresh();}
URL.createObjectURL=function(value){const url=nativeCreate.call(URL,value);if(value instanceof Blob&&value.size>0&&value.size<=15*1024*1024){recent.set(url,value);while(recent.size>32)recent.delete(recent.keys().next().value);}return url;};
URL.revokeObjectURL=function(url){recent.delete(url);return nativeRevoke.call(URL,url);};
HTMLAnchorElement.prototype.click=function(){const name=this.download,blob=recent.get(this.href);if(blob&&isImageName(name))select(blob,name);return nativeClick.call(this);};
const wrap=document.createElement('aside');wrap.id='milo-factory-export';wrap.style.cssText='position:fixed;z-index:99999;right:12px;bottom:12px;width:min(320px,calc(100vw - 24px));background:#242535;color:#eee;border:1px solid #77738b;border-radius:10px;padding:10px;font:13px system-ui,sans-serif;box-shadow:0 6px 24px #0006;';
const heading=document.createElement('strong');heading.textContent='MILO · 완성 이미지 저장';const toggle=document.createElement('button');toggle.textContent='접기';toggle.style.cssText='float:right;color:white;background:transparent;border:0;cursor:pointer';
const content=document.createElement('div'),state=document.createElement('p');state.setAttribute('role','status');state.style.cssText='margin:8px 0;color:#c9c4dd;line-height:1.45;overflow-wrap:anywhere';
const choose=document.createElement('button'),send=document.createElement('button');choose.textContent='내보낸 이미지 선택';send.textContent='이미지팩토리로 저장';[choose,send].forEach(b=>b.style.cssText='cursor:pointer;border:1px solid #736ca7;border-radius:7px;padding:7px 8px;margin:3px;background:#4a446d;color:#fff;font:inherit');
const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.hidden=true;
choose.onclick=()=>input.click();input.onchange=()=>{if(input.files[0])select(input.files[0],input.files[0].name);};
send.onclick=async()=>{if(!latest)return;send.disabled=true;choose.disabled=true;try{const result=await sendPhotoFinal([{blob:latest,title:filename.replace(/\.[^.]+$/,''),category:'기타',engine:'editor-export'}],m=>state.textContent=m);state.textContent=resultText(result);}catch(e){state.textContent=e.message;}finally{send.disabled=false;choose.disabled=false;}};
toggle.onclick=()=>{content.hidden=!content.hidden;toggle.textContent=content.hidden?'펼치기':'접기';};
function refresh(){send.disabled=!latest;state.textContent=latest?'선택된 완성 이미지: '+filename:'편집기에서 완성 이미지 PNG/JPEG로 내보내면 자동으로 가져옵니다. 또는 내보낸 파일을 선택하세요.';}
content.append(state,choose,send,input);wrap.append(heading,toggle,content);document.body.append(wrap);refresh();
