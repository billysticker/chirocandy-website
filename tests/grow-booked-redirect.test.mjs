import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const PIXEL_ID = '1677430622530607';

function extractPixelScript(relativePath) {
  const source = fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');
  const scripts = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const code = scripts.find((s) => s.includes('fbevents.js'));
  assert.ok(code, `Expected inline pixel script in ${relativePath}`);
  return { source, code };
}

function runInlineScript(
  relativePath,
  { url, gpc = false, inIframe = false, sessionStore = new Map() } = {}
) {
  const { source, code } = extractPixelScript(relativePath);
  const appendedScripts = [];
  const navigations = [];
  const replacedUrls = [];
  const timers = [];

  const fallbackLinks = [...source.matchAll(/href="(https:\/\/form\.typeform\.com\/to\/LXXcIiuI[^"]*)"/g)].map(
    (m) => {
      let href = m[1];
      return {
        getAttribute: (name) => (name === 'href' ? href : null),
        setAttribute: (name, value) => {
          if (name === 'href') href = value;
        },
        get href() {
          return href;
        },
      };
    }
  );

  const location = new URL(url);
  location.assign = (target) => {
    navigations.push(target);
  };

  const window = { location };
  window.self = window;
  window.top = inIframe ? {} : window;

  const document = {
    head: { appendChild: (el) => appendedScripts.push(el.src) },
    createElement: () => ({}),
    querySelectorAll: (selector) =>
      selector.includes('form.typeform.com/to/LXXcIiuI') ? fallbackLinks : [],
  };
  const history = {
    state: null,
    replaceState: (_state, _title, nextUrl) => {
      replacedUrls.push(nextUrl);
      const resolved = new URL(nextUrl, location.origin);
      location.pathname = resolved.pathname;
      location.search = resolved.search;
      location.hash = resolved.hash;
    },
  };
  const sessionStorage = {
    getItem: (k) => (sessionStore.has(k) ? sessionStore.get(k) : null),
    setItem: (k, v) => sessionStore.set(k, String(v)),
  };
  const performance = {
    getEntriesByType: () => [{ type: 'navigate' }],
  };
  const setTimeout = (fn, delay) => {
    timers.push({ fn, delay });
    return timers.length;
  };

  const context = {
    PIXEL_ID,
    window,
    document,
    location,
    history,
    navigator: { globalPrivacyControl: gpc },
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
    setTimeout,
  };

  vm.runInNewContext(code, context);

  const queue = () =>
    window.fbq ? JSON.parse(JSON.stringify(window.fbq.queue.map((args) => Array.from(args)))) : [];

  return { source, window, appendedScripts, navigations, replacedUrls, timers, fallbackLinks, queue };
}

test('/grow fires SubmitApplication before delaying redirect to /grow/booked/, preserves only attribution params, and updates fallback link', async () => {
  const url =
    'https://chirocandy.com/grow/?utm_source=meta&utm_medium=paid&utm_campaign=audit&utm_term=chiro&utm_content=vsl1&fbclid=fb123&gclid=gc456&email=private@example.com&extra=drop';
  const page = runInlineScript('src/pages/grow.astro', { url });

  assert.ok(page.source.includes('data-tf-widget="LXXcIiuI"'));
  assert.ok(page.source.includes('data-tf-on-submit="ccGrowLead"'));
  assert.deepEqual(page.appendedScripts, ['https://connect.facebook.net/en_US/fbevents.js']);
  assert.deepEqual(page.queue(), [
    ['init', PIXEL_ID],
    ['trackSingle', PIXEL_ID, 'PageView'],
  ]);

  // Fallback direct Typeform link preserves attribution params and drops PII/extra params
  assert.equal(page.fallbackLinks.length, 1);
  assert.equal(
    page.fallbackLinks[0].href,
    'https://form.typeform.com/to/LXXcIiuI?utm_source=meta&utm_medium=paid&utm_campaign=audit&utm_term=chiro&utm_content=vsl1&fbclid=fb123&gclid=gc456'
  );

  // Invalid formId or missing responseId must not fire pixel or redirect
  await page.window.ccGrowLead({ formId: 'WRONG', responseId: 'resp-1' });
  await page.window.ccGrowLead({ formId: 'LXXcIiuI' });
  assert.equal(page.queue().length, 2);
  assert.equal(page.timers.length, 0);
  assert.equal(page.navigations.length, 0);

  // Valid submit fires SubmitApplication first, then schedules redirect after a delay
  await page.window.ccGrowLead({ formId: 'LXXcIiuI', responseId: 'resp-1' });
  const afterSubmit = page.queue();
  assert.equal(afterSubmit.length, 3);
  assert.equal(afterSubmit[2][0], 'trackSingle');
  assert.equal(afterSubmit[2][1], PIXEL_ID);
  assert.equal(afterSubmit[2][2], 'SubmitApplication');
  assert.match(afterSubmit[2][4].eventID, /^cc_app_[0-9a-f]{64}$/);

  // Must not have navigated synchronously before the delay elapses
  assert.equal(page.navigations.length, 0);
  assert.equal(page.timers.length, 1);
  assert.ok(page.timers[0].delay >= 300, `Expected redirect delay >= 300ms, got ${page.timers[0].delay}`);

  // Duplicate submit with same responseId must not double-fire or schedule a second redirect
  await page.window.ccGrowLead({ formId: 'LXXcIiuI', responseId: 'resp-1' });
  assert.equal(page.queue().length, 3);
  assert.equal(page.timers.length, 1);

  // Flushing timer navigates to /grow/booked/ with attribution params + #audit-booked
  page.timers[0].fn();
  assert.deepEqual(page.navigations, [
    '/grow/booked/?utm_source=meta&utm_medium=paid&utm_campaign=audit&utm_term=chiro&utm_content=vsl1&fbclid=fb123&gclid=gc456#audit-booked',
  ]);
});

test('/grow redirects to /grow/booked/#audit-booked when no attribution params are present', async () => {
  const page = runInlineScript('src/pages/grow.astro', {
    url: 'https://chirocandy.com/grow/',
  });

  await page.window.ccGrowLead({ formId: 'LXXcIiuI', responseId: 'resp-2' });
  assert.equal(page.timers.length, 1);
  page.timers[0].fn();
  assert.deepEqual(page.navigations, ['/grow/booked/#audit-booked']);
});

test('/grow still redirects under Global Privacy Control without loading Meta Pixel', async () => {
  const page = runInlineScript('src/pages/grow.astro', {
    url: 'https://chirocandy.com/grow/?utm_source=meta&fbclid=fb999',
    gpc: true,
  });

  assert.deepEqual(page.appendedScripts, []);
  assert.equal(page.window.fbq, undefined);

  await page.window.ccGrowLead({ formId: 'LXXcIiuI', responseId: 'resp-gpc' });
  assert.deepEqual(page.navigations, ['/grow/booked/?utm_source=meta&fbclid=fb999#audit-booked']);
});

test('/grok-patients/registered/ fires CompleteRegistration + SubmitApplication, delays redirect to /grow/booked/, keeps attribution params, and updates fallback link', async () => {
  const url =
    'https://chirocandy.com/grok-patients/registered/?utm_source=webinar&utm_medium=email&utm_campaign=grok&utm_term=dc&utm_content=cta&fbclid=fb777&gclid=gc888&email=private@example.com';
  const page = runInlineScript('public/grok-patients/registered/index.html', { url });

  assert.equal(page.fallbackLinks.length, 1);
  assert.equal(
    page.fallbackLinks[0].href,
    'https://form.typeform.com/to/LXXcIiuI?utm_source=webinar&utm_medium=email&utm_campaign=grok&utm_term=dc&utm_content=cta&fbclid=fb777&gclid=gc888'
  );

  // PageView + CompleteRegistration already fired on load
  const initial = page.queue();
  assert.equal(initial.length, 3);
  assert.equal(initial[2][2], 'CompleteRegistration');

  // Submitting Typeform fires SubmitApplication first, then delays redirect
  await page.window.ccGrowLead({ formId: 'LXXcIiuI', responseId: 'resp-webinar' });
  const afterSubmit = page.queue();
  assert.equal(afterSubmit.length, 4);
  assert.equal(afterSubmit[3][2], 'SubmitApplication');
  assert.equal(page.navigations.length, 0);
  assert.equal(page.timers.length, 1);
  assert.ok(page.timers[0].delay >= 300);

  page.timers[0].fn();
  assert.deepEqual(page.navigations, [
    '/grow/booked/?utm_source=webinar&utm_medium=email&utm_campaign=grok&utm_term=dc&utm_content=cta&fbclid=fb777&gclid=gc888#audit-booked',
  ]);
});

test('/grok-patients/registered/ still redirects under Global Privacy Control without loading Meta Pixel', async () => {
  const page = runInlineScript('public/grok-patients/registered/index.html', {
    url: 'https://chirocandy.com/grok-patients/registered/?utm_source=webinar',
    gpc: true,
  });

  assert.deepEqual(page.appendedScripts, []);
  assert.equal(page.window.fbq, undefined);

  await page.window.ccGrowLead({ formId: 'LXXcIiuI', responseId: 'resp-webinar-gpc' });
  assert.deepEqual(page.navigations, ['/grow/booked/?utm_source=webinar#audit-booked']);
});

test('/grow/booked/ fires Schedule on top-level #audit-booked, strips hash and PII, keeps attribution params, and skips Schedule inside iframes', () => {
  const booked = runInlineScript('src/pages/grow/booked.astro', {
    url: 'https://chirocandy.com/grow/booked/?utm_source=meta&utm_medium=paid&utm_campaign=audit&utm_term=chiro&utm_content=vsl1&fbclid=fb123&gclid=gc456&invitee_email=doc@clinic.com#audit-booked',
  });

  assert.deepEqual(booked.replacedUrls, [
    '/grow/booked/?utm_source=meta&utm_medium=paid&utm_campaign=audit&utm_term=chiro&utm_content=vsl1&fbclid=fb123&gclid=gc456',
  ]);
  const q = booked.queue();
  assert.equal(q.length, 3);
  assert.deepEqual(q[0], ['init', PIXEL_ID]);
  assert.deepEqual(q[1], ['trackSingle', PIXEL_ID, 'PageView']);
  assert.equal(q[2][0], 'trackSingle');
  assert.equal(q[2][1], PIXEL_ID);
  assert.equal(q[2][2], 'Schedule');
  assert.match(q[2][4].eventID, /^cc_schedule_/);

  // Direct visit without #audit-booked must not fire Schedule
  const direct = runInlineScript('src/pages/grow/booked.astro', {
    url: 'https://chirocandy.com/grow/booked/?utm_source=meta',
  });
  assert.deepEqual(direct.queue(), [
    ['init', PIXEL_ID],
    ['trackSingle', PIXEL_ID, 'PageView'],
  ]);

  // Embedded iframe load must not double-fire Schedule if Typeform redirects inside an iframe
  const framed = runInlineScript('src/pages/grow/booked.astro', {
    url: 'https://chirocandy.com/grow/booked/?utm_source=meta#audit-booked',
    inIframe: true,
  });
  assert.deepEqual(framed.queue(), [
    ['init', PIXEL_ID],
    ['trackSingle', PIXEL_ID, 'PageView'],
  ]);
});
