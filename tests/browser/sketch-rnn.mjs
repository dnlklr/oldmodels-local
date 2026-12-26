// Use a native loopback installation with all four optional Sketch-RNN checkpoints installed.
// No model downloads, GPU execution, or external network access in this test.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.OLD_MODELS_PLAYWRIGHT
  ? pathToFileURL(process.env.OLD_MODELS_PLAYWRIGHT).href : 'playwright');
const base = process.env.OLD_MODELS_TEST_URL ?? 'http://127.0.0.1:4338';
const target = new URL(base);
assert(['127.0.0.1', 'localhost'].includes(target.hostname));
const browser=await chromium.launch({ channel:'chrome', headless:true, args:['--disable-webgl'] });
try {
  const page=await browser.newPage({viewport:{width:1200,height:820}});
  const errors=[],denied=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route => {
    if(new URL(route.request().url()).origin!==target.origin){denied.push(route.request().url());return route.abort();}
    return route.continue();
  });
  assert.equal((await page.goto(base+'/sketch')).status(),200);
  for(const name of ['cat','dog','rabbit','dogbunny']){
    await page.getByLabel('Checkpoint').selectOption(name);
    await page.getByRole('button',{name:'Generate sketch'}).click();
    await page.waitForFunction(()=>!!document.querySelector('svg[aria-label="Generated vector sketch"]')||!!document.querySelector('[role=alert]'),null,{timeout:90000});
    assert.equal(await page.getByRole('img',{name:'Generated vector sketch'}).count(),1,name);
    const d=await page.locator('svg[aria-label="Generated vector sketch"] path').getAttribute('d');
    assert(d.length>20 && /L/.test(d),name);
    console.log(name,'CPU vector output passed');
  }
  assert.equal((await page.request.get(base+'/api/local/sketch/unknown.gen.json')).status(),404);
  assert.equal((await page.request.get(base+'/api/local/sketch/cat.gen.json',{headers:{Origin:'https://example.org'}})).status(),404);
  assert.deepEqual(denied,[]);
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
