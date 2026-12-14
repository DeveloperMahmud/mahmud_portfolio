import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { heroConfigSchema } from '../dist/src/lib/hero-config.js';

test('CMS site config write path applies hero validation', async () => {
  const route = await readFile(new URL('../src/routes/maintenance.ts', import.meta.url), 'utf8');
  assert.match(route, /heroConfig:heroConfigSchema\.optional\(\)/);
});

test('hero card validation preserves unrelated configuration', () => {
  const value = {
    leadText: 'I DESIGN',
    futureField: { enabled: true },
    printCards: [
      { x: -16, y: 18, scale: 75, rotation: 15, image: '/uploads/card.webp', icon: 'LAYERS' },
      { x: 16, y: -18, scale: 110, rotation: -15, image: 'https://cdn.example.com/card.webp', icon: 'NONE' }
    ]
  };
  assert.deepEqual(heroConfigSchema.parse(value), value);
});

test('hero card validation accepts defaults and an empty custom image', () => {
  assert.deepEqual(heroConfigSchema.parse({ printCards: [{ image: '' }, {}] }), {
    printCards: [{ image: '' }, {}]
  });
});

test('hero card validation rejects unbounded values, excess cards and unknown fields', () => {
  for (const printCards of [
    [{ x: 17 }],
    [{ y: -19 }],
    [{ scale: 111 }],
    [{ rotation: -16 }],
    [{ icon: 'SCRIPT' }],
    [{ image: 'javascript:alert(1)' }],
    [{ image: '//evil.example/card.webp' }],
    [{ image: '/uploads/image name.webp' }],
    [{ image: 'https:example.com/card.webp' }],
    [{ image: '/safe\\bad.webp' }],
    [{ image: 'https://user:password@example.com/card.webp' }],
    [{ extra: true }],
    [{}, {}, {}]
  ]) {
    assert.equal(heroConfigSchema.safeParse({ printCards }).success, false, JSON.stringify(printCards));
  }
});
