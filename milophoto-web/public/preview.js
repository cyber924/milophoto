// Interactive preview of the three original demo images only; full editing is PhotoCraft.
const holder=document.querySelector('.preview-body>.checker');
const checks=[...document.querySelectorAll('input[data-layer]')];
const images=await Promise.all(['background','shadow','product'].map(name=>new Promise((resolve,reject)=>{const img=new Image(); img.onload=()=>resolve({name,img});img.onerror=reject;img.src=`/samples/${name}.png`;})));
const canvas=document.createElement('canvas');canvas.width=480;canvas.height=640;canvas.setAttribute('aria-label','개별 레이어 표시/숨김 미리보기');const ctx=canvas.getContext('2d');
function render(){ctx.clearRect(0,0,480,640);for(const {name,img} of images){if(checks.find(c=>c.dataset.layer===name).checked) ctx.drawImage(img,0,0);}}
holder.replaceChildren(canvas);checks.forEach(c=>c.addEventListener('change',render));render();
