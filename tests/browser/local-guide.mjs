// Run against the full Apple silicon installation with --local.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const { chromium, webkit } = await import(process.env.OLD_MODELS_PLAYWRIGHT
  ? pathToFileURL(process.env.OLD_MODELS_PLAYWRIGHT).href : 'playwright');
const base = process.env.OLD_MODELS_TEST_URL ?? 'http://127.0.0.1:3000';
const target = new URL(base);
assert(['127.0.0.1', 'localhost'].includes(target.hostname));
const local = process.argv.includes('--local');
const path = target.pathname.replace(/\/$/, '');
const guide = path === '/testing' ? path + '/local' : '/local';

for (const engine of [chromium, webkit]) {
  const mobile = engine === webkit;
  const browser = await engine.launch(mobile ? {} : { channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: mobile ? 390 : 1280, height: 844 }, hasTouch: mobile });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.name));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== target.origin) return route.abort();
      // Reproduce the separate foundation site's rewrite on loopback.
      if (path === '/sandbox' && url.pathname === '/local') return route.continue({ url: base + '/local' });
      return route.continue();
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        writeText: async text => { window.copied = text; },
      } });
    });
    const badge = page.locator('.om-local-badge');
    const checkPage = async () => {
      assert.equal(await badge.count(), local ? 1 : 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    for (const route of ['/archive', '/archive/image', '/compare']) {
      assert.equal((await page.goto(base + route)).status(), 200);
      await checkPage();
    }
    const trigger = page.locator('.om-trigger');
    if (mobile) await trigger.tap();
    else await trigger.hover();
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await nav.getByRole('link', { name: 'Run locally' }).click();
    await page.waitForURL(target.origin + guide);
    await checkPage();
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://www.oldmodels.org/local');
    assert.equal(await page.locator('main h1').innerText(), 'Old Models Local');
    assert.equal(await page.locator('#models li').count(), 11);
    assert.equal(await page.locator('#models li a').count(), local ? 11 : 4);
    assert.equal(await page.locator('main a[href="https://github.com/dnlklr/oldmodels-local"]').count(), 1);
    for (const [option, args] of [['starter', '--native musicvae vits'], ['linux', '--docker sd-1-4 vits'], ['mac', '--native --all']]) {
      await page.selectOption('#platform', option);
      const last = './oldmodels start ' + args;
      await page.waitForFunction(value => document.querySelector('#setup > pre code').textContent.endsWith(value), last);
      await page.getByRole('button', { name: 'Copy commands' }).click();
      await page.waitForFunction(value => window.copied?.endsWith(value), last);
      const commands = ['doctor', 'download', 'install', 'start'].map(step => './oldmodels ' + step + ' ' + args);
      assert.equal(await page.evaluate(() => window.copied), commands.join(' &&\n'));
      assert.equal(await page.locator('#setup > pre code').textContent(), commands.join(' &&\n'));
      await checkPage();
    }
    const individual = page.locator('#individual');
    await individual.getByRole('heading', { name: 'Download individual models' }).waitFor();
    for (const id of ['musicvae', 'vits', 'riffusion', 'audioldm', 'musicgen', 'modelscope', 'text2video-zero']) {
      await page.selectOption('#individual-model', 'native:' + id);
      const args = '--native ' + id;
      const download = ['./oldmodels download ' + args + ' --plan', './oldmodels download ' + args, './oldmodels verify ' + args].join(' &&\n');
      const setup = ['doctor', 'install', 'start'].map(step => './oldmodels ' + step + ' ' + args).join(' &&\n');
      assert.equal(await individual.locator('pre code').first().textContent(), download);
      assert.equal(await individual.locator('pre code').last().textContent(), setup);
      await individual.getByRole('button', { name: 'Copy download commands' }).click();
      await page.waitForFunction(value => window.copied === value, download);
      assert(!download.includes('--all'));
      await checkPage();
    }
    for (const id of ['efros-leung', 'image-quilting', 'original-vae', 'draw']) {
      await page.selectOption('#individual-model', 'browser:' + id);
      assert.equal(await individual.getByRole('button', { name: 'Copy download commands' }).count(), 0);
      assert.match(await individual.innerText(), /no separate model download/);
      assert.equal(await individual.locator('pre code').count(), 1);
    }
    await page.selectOption('#individual-model', 'text:eim1-daughter');
    assert.match(await individual.locator('pre code').first().textContent(), /download --native eim1-daughter/);
    assert.equal(await individual.locator('pre code').last().textContent(), ['./oldmodels doctor --native', './oldmodels install --native', './oldmodels start --native'].join(' &&\n'));
    for (const kind of ['cat', 'dog', 'rabbit', 'dogbunny']) {
      await page.selectOption('#individual-model', 'sketch:sketch-rnn-' + kind);
      assert.match(await individual.locator('pre code').first().textContent(), new RegExp('download --native sketch-rnn-' + kind + ' --plan'));
      assert.equal(await individual.locator('pre code').last().textContent(), ['./oldmodels doctor --native', './oldmodels install --native', './oldmodels start --native'].join(' &&\n'));
    }
    await page.selectOption('#individual-model', 'docker:deepdream');
    assert.match(await individual.innerText(), /manual import instructions/);
    assert.match(await individual.locator('pre code').first().textContent(), /download --docker deepdream --plan/);
    await page.selectOption('#individual-model', 'docker:sdxl');
    assert.match(await individual.locator('pre code').last().textContent(), /install --docker sdxl --experimental-gpu sdxl/);
    await individual.getByRole('button', { name: 'Copy individual setup commands' }).click();
    await page.waitForFunction(() => window.copied?.includes('start --docker sdxl --experimental-gpu sdxl'));
    await checkPage();
    for (const [medium, model] of [['audio', 'vits'], ['video', 'modelscope']]) {
      await page.locator(`main a[href="${path}/archive/${medium}"]`).click();
      await page.waitForURL(base + '/archive/' + medium);
      await checkPage();
      const notice = await page.locator('main').innerText();
      assert.match(notice, /Old Models Local runs/);
      assert.equal(notice.includes('generation is currently unavailable'), !local);
      assert.equal(await page.locator('#' + model + ' a').first().getAttribute('href'),
        local ? path + '/' + medium + '?model=' + model : guide + '#' + medium);
      await page.locator(`main a[href="${guide}#${medium}"]`).first().click();
      await page.waitForURL(target.origin + guide + '#' + medium);
      await page.locator('#' + medium + ':target').waitFor();
    }
    if (local) {
      await badge.click();
      await page.waitForURL(target.origin + guide);
    } else {
      for (const route of ['/audio', '/video', '/media', '/api/media']) {
        assert.equal((await page.request.get(base + route)).status(), 404, route);
      }
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(), local ? 'local' : 'hosted', 'guide and navigation passed');
  } finally {
    await browser.close();
  }
}
