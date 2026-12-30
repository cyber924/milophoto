import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
const w=480,h=640,n=w*h;
const byte=x=>Math.max(0,Math.min(255,Math.round(x)));
const rgba=()=>Buffer.alloc(n*4);
function point(b,x,y,r,g,bl,a=255){const k=4*(y*w+x);b[k]=byte(r);b[k+1]=byte(g);b[k+2]=byte(bl);b[k+3]=byte(a);}
function blend(dst,src){for(let i=0;i<dst.length;i+=4){const a=src[i+3]/255;for(let c=0;c<3;c++)dst[i+c]=byte(src[i+c]*a+dst[i+c]*(1-a));dst[i+3]=255;}return dst;}
function rounded(x,y,cx,cy,hw,hh,r){return Math.hypot(Math.max(0,Math.abs(x-cx)-hw+r),Math.max(0,Math.abs(y-cy)-hh+r))-r;}
function makeLayers(){const bg=rgba(), shadow=rgba(), product=rgba();for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const dx=x-240,dy=y-430;const pool=Math.exp(-((dx+135)**2/(210**2)+(dy+190)**2/(320**2)));const floor=y>430?4:0;const light=12*pool; const grain=((x*719+y*47)%19-9)/8;
 point(bg,x,y,209+light+floor+grain,193+light+floor+grain,171+light+floor+grain);const s=68*Math.exp(-((x-258)**2/6500+(y-475)**2/270))+30*Math.exp(-((x-248)**2/1500+(y-459)**2/105));point(shadow,x,y,61,39,24,s);
 const body=rounded(x,y,240,335,75,116,24),cap=rounded(x,y,240,187,39,44,7),neck=rounded(x,y,240,224,38,16,5);
 if(body<1){const u=(x-165)/150,t=Math.sin(Math.PI*Math.max(0,Math.min(1,u)));const shine=24*Math.exp(-(((u-.19)/.045)**2));const a=(1-Math.max(0,body))*255;let r=112+57*t+shine,g=64+48*t+shine,b=27+26*t+shine;if(y>=290&&y<397&&Math.abs(x-240)<62){r=228-10*(1-t);g=216-10*(1-t);b=191-10*(1-t);if((y>332&&y<335&&Math.abs(x-240)<30)||(y>353&&y<355&&Math.abs(x-240)<39)){r=126;g=99;b=67;}}point(product,x,y,r,g,b,a);}
 if(cap<1||neck<1){const t=Math.sin(Math.PI*Math.max(0,Math.min(1,(x-201)/78)));const val=39+35*t+((x%5===0)?5:0);point(product,x,y,val+12,val+7,val,255*(1-Math.max(0,Math.min(cap,neck))));}
}return [{name:'Product - original protected',data:product},{name:'Contact shadow',data:shadow},{name:'Warm studio background',data:bg}];}
const u16=n=>{const a=Buffer.alloc(2);a.writeUInt16BE(n);return a},u32=n=>{const a=Buffer.alloc(4);a.writeUInt32BE(n);return a},i16=n=>{const a=Buffer.alloc(2);a.writeInt16BE(n);return a},str=s=>Buffer.from(s,'ascii'),buf=arr=>Buffer.concat(arr);
function channel(b,c){const out=Buffer.alloc(n);for(let i=0;i<n;i++)out[i]=b[i*4+c];return out;}
function psd(layers,merged){const records=[],pixels=[];for(const l of layers){const name=str(l.name),padded=Buffer.alloc(Math.ceil((name.length+1)/4)*4);padded[0]=name.length;name.copy(padded,1);const extra=buf([u32(0),u32(0),padded]);records.push(buf([u32(0),u32(0),u32(h),u32(w),u16(4),...[-1,0,1,2].flatMap(c=>[i16(c),u32(2+n)]),str('8BIMnorm'),Buffer.from([255,0,0,0]),u32(extra.length),extra]));for(const c of [3,0,1,2])pixels.push(buf([u16(0),channel(l.data,c)]));}
 let info=buf([i16(layers.length),...records,...pixels]);if(info.length%2)info=buf([info,Buffer.alloc(1)]);const lm=buf([u32(info.length),info,u32(0)]);return buf([str('8BPS'),u16(1),Buffer.alloc(6),u16(3),u32(h),u32(w),u16(8),u16(3),u32(0),u32(0),u32(lm.length),lm,u16(0),...([0,1,2].map(c=>channel(merged,c)))]);}
let table=Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):c>>>1;return c>>>0});
function crc(b){let c=0xffffffff;for(const v of b)c=table[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function png(b){const ch=(s,d)=>{const p=buf([str(s),d]);return buf([u32(d.length),p,u32(crc(p))]);};const data=Buffer.alloc(h*(w*4+1));for(let y=0;y<h;y++)b.copy(data,y*(w*4+1)+1,y*w*4,(y+1)*w*4);return buf([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',buf([u32(w),u32(h),Buffer.from([8,6,0,0,0])])),ch('IDAT',deflateSync(data)),ch('IEND',Buffer.alloc(0))]);}
export function makeDemo(dir){const layers=makeLayers();const merged=blend(blend(Buffer.from(layers[2].data),layers[1].data),layers[0].data);writeFileSync(join(dir,'milo-product.psd'),psd([...layers].reverse(),merged));['product','shadow','background'].forEach((name,i)=>writeFileSync(join(dir,name+'.png'),png(layers[i].data)));writeFileSync(join(dir,'preview.png'),png(merged));}
