import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {homedir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const lock=JSON.parse(readFileSync(new URL('../config/daughter-artifact-lock.json',import.meta.url)));
const root=process.env.OLD_MODELS_DAUGHTER_TEST_MODELS || path.join(homedir(),'.local/share/oldmodels/models');
const present=lock.files.every(f=>existsSync(path.join(root,f.path)));

test('Daughter pinned worker reproduces reference and fresh seeds, with no network', {skip:!present}, ()=>{
  const assets={};
  for(const f of lock.files){
    const bytes=readFileSync(path.join(root,f.path));
    assert.equal(bytes.length,f.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);
    assets[path.basename(f.path)]=bytes;
  }
  const messages=[];
  const self={postMessage:m=>messages.push(m)};
  const sandbox=vm.createContext({self});
  vm.runInContext(assets['daughter-model.js'].toString('utf8'),sandbox,{timeout:5000});
  const bytes=assets['daughter-packed.f32'];
  self.onmessage({data:{meta:JSON.parse(assets['daughter-meta.json']),bytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)}});
  assert.equal(messages.at(-1).ready,true);
  function generate(seed,length=16,input='~花兒') {
    messages.length=0;
    self.onmessage({data:{input,seed,length,temperature:1,count:1}});
    assert.equal(messages.at(-1).done,true,JSON.stringify(messages));
    return messages.filter(m=>typeof m.text==='string').at(-1).text;
  }
  assert.equal('花兒'+generate(2),'花兒明年我唱千年，愛你。愛你。愛你。');
  const novel=generate(20261225,24,'~今夜');
  assert.equal(Array.from(novel).length,24);
  assert.equal(novel,generate(20261225,24,'~今夜'));
  assert.notEqual(novel,generate(20261226,24,'~今夜'));
});
