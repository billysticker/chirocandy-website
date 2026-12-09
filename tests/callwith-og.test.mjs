import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const TEAM_BOOKING_LINKS = [
  {
    slug: 'callwithamanda',
    name: 'Amanda',
    destination: '/schedule-with-amanda/',
    image: 'og-callwithamanda.png',
  },
  {
    slug: 'callwithandrew',
    name: 'Andrew',
    destination: 'https://andrew.chirocandy.com/schedule-with-andrew',
    image: 'og-callwithandrew.png',
  },
  {
    slug: 'callwithben',
    name: 'Ben',
    destination: 'https://go.chirocandy.com/schedule-with-ben',
    image: 'og-callwithben.png',
  },
  {
    slug: 'callwithhollie',
    name: 'Hollie',
    destination: 'https://hollie.chirocandy.com/strategycall',
    image: 'og-callwithhollie.png',
  },
  {
    slug: 'callwithryan',
    name: 'Ryan',
    destination: 'https://go.chirocandy.com/schedule-with-ryan',
    image: 'og-callwithryan.png',
  },
  {
    slug: 'callwithtaylor',
    name: 'Taylor',
    destination: '/schedule-with-taylor/',
    image: 'og-callwithtaylor.png',
  },
  {
    slug: 'callwithbrenden',
    name: 'Brenden',
    destination: '/schedule-with-brenden/',
    image: 'og-callwithbrenden.png',
  },
  {
    slug: 'callwithtomas',
    name: 'Tomas',
    destination: '/schedule-with-tomas/',
    image: 'og-callwithtomas.png',
  },
];

function getMetaContent(html, attrName, attrValue) {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `<meta\\s+[^>]*${attrName}=["']${escaped}["'][^>]*content=["']([^"']+)["'][^>]*>`,
    'i',
  );
  const match = html.match(pattern);
  return match ? match[1] : null;
}

test('all 8 team callwith pages serve OG/Twitter preview tags, noindex, and instant redirect', () => {
  for (const person of TEAM_BOOKING_LINKS) {
    const htmlPath = join('public', person.slug, 'index.html');
    assert.ok(existsSync(htmlPath), `Missing ${htmlPath}`);
    const html = readFileSync(htmlPath, 'utf8');

    const expectedImageUrl = `https://chirocandy.com/images/${person.image}`;
    const expectedPageUrl = `https://chirocandy.com/${person.slug}/`;

    assert.equal(
      getMetaContent(html, 'property', 'og:title'),
      `Book a Call with ${person.name} | ChiroCandy`,
      `${person.slug} og:title mismatch`,
    );
    assert.ok(
      getMetaContent(html, 'property', 'og:description')?.includes(person.name),
      `${person.slug} og:description should mention ${person.name}`,
    );
    assert.equal(
      getMetaContent(html, 'property', 'og:image'),
      expectedImageUrl,
      `${person.slug} og:image mismatch`,
    );
    assert.equal(
      getMetaContent(html, 'property', 'og:url'),
      expectedPageUrl,
      `${person.slug} og:url mismatch`,
    );
    assert.equal(
      getMetaContent(html, 'name', 'twitter:card'),
      'summary_large_image',
      `${person.slug} twitter:card mismatch`,
    );
    assert.equal(
      getMetaContent(html, 'name', 'twitter:image'),
      expectedImageUrl,
      `${person.slug} twitter:image mismatch`,
    );
    assert.equal(
      getMetaContent(html, 'name', 'robots'),
      'noindex, nofollow',
      `${person.slug} robots meta must be noindex, nofollow`,
    );
    assert.ok(
      !/http-equiv=["']refresh["']/i.test(html),
      `${person.slug} must not use meta refresh so crawlers stay on the OG page`,
    );
    assert.ok(
      html.includes(`var target = "${person.destination}";`) &&
        html.includes('window.location.replace('),
      `${person.slug} must immediately forward visitors to ${person.destination}`,
    );
    assert.ok(
      html.includes(`href="${person.destination}"`),
      `${person.slug} must include a fallback link to ${person.destination}`,
    );
  }
});

test('all 8 OG preview card PNGs exist in public/images and are 1200x630', () => {
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const person of TEAM_BOOKING_LINKS) {
    const imgPath = join('public', 'images', person.image);
    assert.ok(existsSync(imgPath), `Missing ${imgPath}`);
    const buf = readFileSync(imgPath);
    assert.ok(buf.subarray(0, 8).equals(pngSignature), `${imgPath} is not a valid PNG`);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert.equal(width, 1200, `${imgPath} width should be 1200`);
    assert.equal(height, 630, `${imgPath} height should be 630`);
  }
});

test('vercel.json removes only the 8 team callwith redirects, preserves callwithbilly, and adds X-Robots-Tag', () => {
  const vercelConfig = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const redirectSources = new Set(vercelConfig.redirects.map((r) => r.source));

  for (const person of TEAM_BOOKING_LINKS) {
    assert.ok(!redirectSources.has(`/${person.slug}`), `/${person.slug} redirect should be removed`);
    assert.ok(!redirectSources.has(`/${person.slug}/`), `/${person.slug}/ redirect should be removed`);
  }

  const billyNoSlash = vercelConfig.redirects.find((r) => r.source === '/callwithbilly');
  const billyWithSlash = vercelConfig.redirects.find((r) => r.source === '/callwithbilly/');
  assert.equal(billyNoSlash?.destination, 'https://calendly.com/billysticker/15-min-chirocandy-call');
  assert.equal(billyWithSlash?.destination, 'https://calendly.com/billysticker/15-min-chirocandy-call');

  const noindexRule = vercelConfig.headers.find(
    (h) =>
      h.source.includes('callwith') &&
      h.headers.some((hdr) => hdr.key === 'X-Robots-Tag' && hdr.value === 'noindex, nofollow'),
  );
  assert.ok(noindexRule, 'vercel.json should set X-Robots-Tag: noindex, nofollow for team callwith routes');
  for (const person of TEAM_BOOKING_LINKS) {
    const shortName = person.slug.replace('callwith', '');
    assert.ok(noindexRule.source.includes(shortName), `X-Robots-Tag rule should cover ${person.slug}`);
  }
});

test('team callwith URLs are absent from llms.txt and llms-full.txt', () => {
  for (const file of ['public/llms.txt', 'public/llms-full.txt']) {
    const content = readFileSync(file, 'utf8');
    for (const person of TEAM_BOOKING_LINKS) {
      assert.ok(!content.includes(person.slug), `${file} should not mention ${person.slug}`);
    }
  }
});
