import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const [script,styles]=await Promise.all([
  readFile(new URL('../portfolio/admin-media-ux.js',import.meta.url),'utf8'),
  readFile(new URL('../portfolio/admin-media-ux.css',import.meta.url),'utf8')
]);

test('media UX enhancer preserves existing controls and adds reversible utilities',()=>{
  assert.match(script,/querySelector\('#mediaTab'\)/);
  assert.match(script,/MutationObserver/);
  assert.match(script,/data-quick-preview/);
  assert.match(script,/COPY SELECTED URLS/);
  assert.match(script,/EXPORT PAGE CSV/);
  assert.match(script,/DataTransfer/);
  assert.match(script,/dialog\.addEventListener\('cancel'/);
  assert.doesNotMatch(script,/innerHTML\s*=\s*.*mediaGrid/);
});

test('media UX has mobile, focus and reduced-motion coverage',()=>{
  assert.match(styles,/:focus-visible/);
  assert.match(styles,/@media\(max-width:700px\)/);
  assert.match(styles,/@media\(prefers-reduced-motion:reduce\)/);
  assert.match(styles,/\.media-card-broken/);
});
