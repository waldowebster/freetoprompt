import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../analytics.js', import.meta.url), 'utf8');
function boot({host = 'freetoprompt.com', protocol = 'https:', native = false, privacy = {}, configured = true} = {}) {
  const scripts = [];
  const window = native ? {PromptNative: {}} : {};
  const configuredSource = configured ? source.replace(/const measurementId = '[^']*';/, "const measurementId = 'G-TESTONLY';") : source;
  const document = {
    createElement: () => ({}),
    head: {append: script => scripts.push(script)},
    getElementById() { throw Error('Analytics must never access script content'); },
  };
  vm.runInNewContext(configuredSource, {
    window, document, navigator: privacy,
    location: {hostname: host, protocol, search: '?script=private', hash: '#private'},
  });
  return {scripts, events: (window.dataLayer || []).map(args => Array.from(args))};
}

test('analytics never runs on forks, local previews, native apps, or opted-out browsers', () => {
  for (const options of [{host: 'localhost'}, {host: 'example.com'}, {protocol: 'file:'}, {native: true}, {privacy: {globalPrivacyControl: true}}, {privacy: {doNotTrack: '1'}}]) {
    const result = boot(options);
    assert.equal(result.scripts.length, 0);
    assert.equal(result.events.length, 0);
  }
});

test('production tracking excludes private input and disables advertising features', () => {
  const {scripts, events} = boot();
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-TESTONLY');
  assert.equal(scripts[0].async, true);
  const [, id, config] = events.find(event => event[0] === 'config');
  assert.equal(id, 'G-TESTONLY');
  assert.equal(config.allow_google_signals, false);
  assert.equal(config.allow_ad_personalization_signals, false);
  assert.equal(config.page_location, 'https://freetoprompt.com/');
  assert.equal(config.page_referrer, '');
  assert.ok(!JSON.stringify(events).includes('private'));
});

test('a missing measurement ID makes no network requests', () => {
  const unconfigured = source.replace(/const measurementId = '[^']*';/, "const measurementId = '';");
  const scripts = [];
  vm.runInNewContext(unconfigured, {
    window: {}, location: {protocol: 'https:', hostname: 'freetoprompt.com'}, navigator: {},
    document: {createElement: () => ({}), head: {append: item => scripts.push(item)}},
  });
  assert.equal(scripts.length, 0);
});
