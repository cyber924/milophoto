import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';
import { makeDemo } from './demo.mjs';

const version = '0.25.0';
const expected = '8a6709a9627548561374e3d9b07675b28686254c18fe6851835d8c08aaa20c92';
const url = `https://github.com/storytold/photocraft/releases/download/v${version}/photocraft-web-${version}.zip`;
const work = mkdtempSync(join(tmpdir(), 'milo-photo-'));
try {
  const archive = join(work, 'release.zip');
  if (process.env.PHOTOCRAFT_LOCAL_ARCHIVE) cpSync(process.env.PHOTOCRAFT_LOCAL_ARCHIVE, archive);
  else execFileSync('curl', ['--fail','--location','--retry','2','--max-time','240','--output',archive,url], {stdio: 'inherit'});
  const hash = createHash('sha256').update(readFileSync(archive)).digest('hex');
  if (hash !== expected) throw new Error(`PhotoCraft archive checksum mismatch: ${hash}`);
  execFileSync('unzip', ['-q',archive,'-d',work], {stdio:'inherit'});
  const release = join(work,`photocraft-web-${version}`);
  if (!existsSync(join(release,'app','parts.txt'))) throw new Error('Missing upstream WASM payload');
  rmSync('dist', {recursive:true,force:true}); mkdirSync('dist', {recursive:true});
  cpSync('public','dist',{recursive:true});
  cpSync(release,'dist/editor',{recursive:true});
  const editorEntry='dist/editor/index.html';writeFileSync(editorEntry,readFileSync(editorEntry,'utf8').replace('</body>','<script type="module" src="/editor-transfer.js"></script></body>'));
  mkdirSync('dist/samples',{recursive:true});
  makeDemo('dist/samples');
  const parts=readFileSync(join(release,'app','parts.txt'),'utf8');
  writeFileSync('dist/engine.json',JSON.stringify({engine:'PhotoCraft',version,archiveSha256:hash,source:'https://github.com/storytold/photocraft',parts:parts.trim().split(/\s+/).filter(x=>x.includes('.part-')),auth:false,cloudStorage:false},null,2));
  console.log(`MILO Photo · verified official PhotoCraft ${version} archive ${hash}`);
  console.log('Web build complete, source engine unmodified.');
} finally { rmSync(work,{recursive:true,force:true}); }
