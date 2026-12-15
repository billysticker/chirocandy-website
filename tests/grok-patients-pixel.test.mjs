import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const PIXEL_ID = '1677430622530607';

function extractScripts(html) {
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
}

function runPageScripts(relativePath, { gpc = false, navType = 'navigate', sessionStore = new Map(), localStore = new Map(), url = 'https://chirocandy.com/grok-patients/' } = {}) {
  const html = fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');
  const scripts = extractScripts(html).filter((s) => s.includes('chirocandy-cookie-consent') || s.includes('fbevents.js'));
  const appendedScripts = [];
  const listeners = { banner: [], manage: [] };
  const banner = {
    hidden: true,
    querySelector: () => ({ focus() {} }),
    addEventListener: (_, fn) => listeners.banner.push(fn),
  };
  const manage = {
    hidden: true,
    focus() {},
    addEventListener: (_, fn) => listeners.manage.push(fn),
  };
  const navigations = [];
  const timers = [];
  const location = new URL(url);
  location.assign = (target) => navigations.push(target);
  const window = { location };
  const document = {
    head: { appendChild: (el) => appendedScripts.push(el.src) },
    createElement: () => ({}),
    getElementById: (id) => (id === 'cookie-bar' ? banner : id === 'cookie-settings' ? manage : null),
    querySelectorAll: () => [],
  };
  const localStorage = {
    getItem: (k) => (localStore.has(k) ? localStore.get(k) : null),
    setItem: (k, v) => localStore.set(k, String(v)),
  };
  const sessionStorage = {
    getItem: (k) => (sessionStore.has(k) ? sessionStore.get(k) : null),
    setItem: (k, v) => sessionStore.set(k, String(v)),
  };
  const performance = {
    getEntriesByType: (type) => (type === 'navigation' ? [{ type: navType }] : []),
  };
  const navigator = { globalPrivacyControl: gpc };

  const context = {
    window,
    document,
    location: window.location,
    navigator,
    localStorage,
    sessionStorage,
    performance,
    crypto: crypto.webcrypto,
    TextEncoder,
    Uint8Array,
    Set,
    URL,
    URLSearchParams,
    Date,
    Math,
    setTimeout: (fn, delay) => {
      timers.push({ fn, delay });
      return timers.length;
    },
  };

  for (const code of scripts) {
    vm.runInNewContext(code, context);
  }

  const clickChoice = (choice) => {
    const target = { closest: () => ({ dataset: { choice } }) };
    listeners.banner.forEach((fn) => fn({ target }));
  };

  const queue = () => (window.fbq ? JSON.parse(JSON.stringify(window.fbq.queue.map((args) => Array.from(args)))) : []);
  return { html, window, appendedScripts, navigations, timers, queue, clickChoice };
}

test('/grok-patients/ loads Meta Pixel directly and fires PageView + ViewContent without double-firing on consent click', () => {
  const page = runPageScripts('public/grok-patients/index.html');
  assert.deepEqual(page.appendedScripts, ['https://connect.facebook.net/en_US/fbevents.js']);
  assert.deepEqual(page.queue(), [
    ['init', PIXEL_ID],
    ['trackSingle', PIXEL_ID, 'PageView'],
    ['trackSingle', PIXEL_ID, 'ViewContent', { content_name: 'Grok Bot Webinar Registration', content_category: 'Webinar' }],
  ]);

  page.clickChoice('accepted');
  assert.equal(page.appendedScripts.length, 1);
  assert.equal(page.queue().length, 3);
});

test('/grok-patients/ respects Global Privacy Control', () => {
  const page = runPageScripts('public/grok-patients/index.html', { gpc: true });
  assert.deepEqual(page.appendedScripts, []);
  assert.equal(page.window.fbq, undefined);
});

test('/grok-patients/registered/ fires PageView + CompleteRegistration once per visit, skips on reload or repeat session, and fires SubmitApplication on Typeform submit', async () => {
  const sessionStore = new Map();
  const first = runPageScripts('public/grok-patients/registered/index.html', {
    navType: 'navigate',
    sessionStore,
    url: 'https://chirocandy.com/grok-patients/registered/',
  });

  assert.ok(first.html.includes('data-tf-on-submit="ccGrowLead"'));
  assert.ok(first.html.includes('data-tf-transitive-search-params="utm_source,utm_medium,utm_campaign,utm_term,utm_content,fbclid,gclid"'));
  assert.deepEqual(first.appendedScripts, ['https://connect.facebook.net/en_US/fbevents.js']);

  const firstQueue = first.queue();
  assert.equal(firstQueue.length, 3);
  assert.deepEqual(firstQueue[0], ['init', PIXEL_ID]);
  assert.deepEqual(firstQueue[1], ['trackSingle', PIXEL_ID, 'PageView']);
  assert.equal(firstQueue[2][0], 'trackSingle');
  assert.equal(firstQueue[2][1], PIXEL_ID);
  assert.equal(firstQueue[2][2], 'CompleteRegistration');
  assert.deepEqual(firstQueue[2][3], { content_name: 'Grok Bot Webinar' });
  assert.match(firstQueue[2][4].eventID, /^cc_reg_/);

  // Clicking cookie accept must not double-fire
  first.clickChoice('accepted');
  assert.equal(first.appendedScripts.length, 1);
  assert.equal(first.queue().length, 3);

  // Typeform submit fires SubmitApplication once per responseId
  await first.window.ccGrowLead({ formId: 'WRONG', responseId: 'resp-1' });
  await first.window.ccGrowLead({ formId: 'LXXcIiuI' });
  assert.equal(first.queue().length, 3);

  await first.window.ccGrowLead({ formId: 'LXXcIiuI', responseId: 'resp-1' });
  await first.window.ccGrowLead({ formId: 'LXXcIiuI', responseId: 'resp-1' });
  const afterSubmit = first.queue();
  assert.equal(afterSubmit.length, 4);
  assert.equal(afterSubmit[3][2], 'SubmitApplication');
  assert.match(afterSubmit[3][4].eventID, /^cc_app_[0-9a-f]{64}$/);

  // Same-session revisit must not re-fire CompleteRegistration
  const revisit = runPageScripts('public/grok-patients/registered/index.html', {
    navType: 'navigate',
    sessionStore,
    url: 'https://chirocandy.com/grok-patients/registered/',
  });
  assert.deepEqual(revisit.queue(), [
    ['init', PIXEL_ID],
    ['trackSingle', PIXEL_ID, 'PageView'],
  ]);

  // Reload (even with fresh/empty sessionStorage) must not fire CompleteRegistration
  const reload = runPageScripts('public/grok-patients/registered/index.html', {
    navType: 'reload',
    sessionStore: new Map(),
    url: 'https://chirocandy.com/grok-patients/registered/',
  });
  assert.deepEqual(reload.queue(), [
    ['init', PIXEL_ID],
    ['trackSingle', PIXEL_ID, 'PageView'],
  ]);
});

test('/grok-patients/registered/ respects Global Privacy Control', () => {
  const page = runPageScripts('public/grok-patients/registered/index.html', {
    gpc: true,
    url: 'https://chirocandy.com/grok-patients/registered/',
  });
  assert.deepEqual(page.appendedScripts, []);
  assert.equal(page.window.fbq, undefined);
});
