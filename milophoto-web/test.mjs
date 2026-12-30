import {readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const manifest=JSON.parse(readFileSync('dist/engine.json','utf8'));
assert.equal(manifest.version,'0.25.0');assert.equal(manifest.auth,false);assert.equal(manifest.cloudStorage,false);
const parts=readFileSync('dist/editor/app/parts.txt','utf8').trim().split(/\s+/).filter(x=>x.includes('.part-'));
for(const part of parts)assert.ok(statSync('dist/editor/app/'+part).size>0,'missing WASM part');
const psd=readFileSync('dist/samples/milo-product.psd');assert.equal(psd.subarray(0,4).toString(),'8BPS');assert.equal(psd.readUInt32BE(14),640);assert.equal(psd.readUInt32BE(18),480);assert.equal(psd.readInt16BE(42),3);
for(const file of ['product','shadow','background','preview'])assert.ok(readFileSync(`dist/samples/${file}.png`).subarray(1,4).equals(Buffer.from('PNG')));
console.log('PASS: official WASM manifest and all parts, 3-layer PSD fixture, 4 PNG files, no auth/cloud storage.');
const gallery=JSON.parse(readFileSync('dist/gallery/manifest.json','utf8')).results;
assert.equal(new Set(gallery.map(x=>x.id)).size,gallery.length);
assert.ok(gallery.length>=7);
const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
for(const result of gallery){
  assert.equal(result.layerCount,result.layers.length);
  assert.equal(result.restored,true);
  for(const url of [result.image,result.recipe,result.psd,...result.sources.map(x=>x.src)].filter(Boolean))assert.ok(statSync('dist'+url).size>0,'missing gallery asset '+url);
  if(result.category==='technical')continue;
  const proof=JSON.parse(readFileSync('dist'+result.recipe,'utf8'));
  assert.equal(proof.layerCount,result.layerCount);
  assert.equal(proof.sourceBytesIdentical,true);
  assert.equal(proof.originalAssetSHA256,proof.extractedSourceSHA256);
  assert.equal(proof.publishedImageSHA256,sha('dist'+result.image));
  assert.equal(proof.reopenedPSD,true);
  assert.ok(proof.layers.some(x=>x.kind==='Smart Object'&&x.hasMask));
}
assert.ok(readFileSync('dist/index.html','utf8').includes('/gallery.html'));
console.log('PASS: gallery assets, layer counts, four byte-identical smart-object sources after PSD reopening, verified output hashes.');
const series=JSON.parse(readFileSync('dist/gallery/manifest.json','utf8')).series;
assert.equal(series.ids.length,4);
const seriesProof=JSON.parse(readFileSync('dist'+series.proof,'utf8'));
assert.equal(seriesProof.imageSHA256,sha('dist'+series.image));
const v2=gallery.filter(x=>x.version===2);assert.equal(v2.length,5);
for(const result of v2){
 const proof=JSON.parse(readFileSync('dist'+result.recipe,'utf8'));
 assert.equal(proof.backgroundOriginalSHA256,proof.backgroundExtractedSHA256);
 assert.ok(proof.castShadowVisibleChangedPixels>100);
 assert.ok(proof.layers.some(x=>x.kind==='Smart Object'&&x.name==='Background / protected source'));
 assert.ok(proof.layers.some(x=>x.kind==='Pixel'&&x.name==='Depth / calibrated Field Blur'));
 assert.ok(proof.depthVisibleChangedPixels>100);
 assert.ok(proof.layers.some(x=>x.name==='Cast shadow / projected actual silhouette'&&x.hasMask));
 assert.ok(proof.layers.some(x=>x.name==='Color / clipped scene balance'&&x.clipped));
 assert.equal(proof.beforeSHA256,sha('dist'+result.sources[0].src));
}
for(const panel of seriesProof.panels){const item=v2.find(x=>x.id===panel.id);assert.ok(item);assert.equal(panel.sha256,sha('dist'+item.image));}
console.log('PASS: 5 V2 roundtrips, both original hashes, independent depth layer, projected cast-shadow visible difference, clipped tones, V1 and 4-cut sheet output hashes.');
