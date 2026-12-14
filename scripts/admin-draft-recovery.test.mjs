import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const recoveryScript = path.join(root, 'portfolio', 'admin-draft-recovery.js');

function editorHtml(owner = 'user-a') {
  return `<!doctype html><html><body data-panel-owner="${owner}">
    <button class="tab" data-tab="dashboard" type="button">Dashboard</button>
    <form id="projectForm">
      <input id="pid" type="hidden" value="p-1">
      <input id="title" value="Server project">
      <input id="projectSecret" type="password" value="never-store-this">
      <input id="coverUpload" type="file">
      <textarea id="description">Server description</textarea>
      <input id="featured" type="checkbox">
      <div class="admin-actions"><button type="submit">Save</button><button id="clearProject" type="button">Clear</button></div>
    </form>
    <form id="contentForm">
      <input id="cid" type="hidden" value="c-1">
      <input id="contentTitle" value="Server journal">
      <input id="contentSlug" value="server-journal">
      <textarea id="contentBody">Server body</textarea>
      <div class="admin-actions"><button type="submit">Save</button><button id="clearContent" type="button">Clear</button></div>
    </form>
    <a id="leave" href="/elsewhere">Leave</a>
  </body></html>`;
}

async function loadEditor(page, owner = 'user-a') {
  await page.route('http://draft.test/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'text/html', body: editorHtml(owner) });
  });
  await page.goto(`http://draft.test/editor-${owner}`);
  await page.addScriptTag({ path: recoveryScript });
  await page.evaluate(() => window.AdminDraftRecovery.ready);
}

test('session draft recovery is scoped, restorable, guarded, and cleared only after save', async () => {
  const installedBrowser = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ].find(existsSync);
  const browser = await chromium.launch({ headless: true, ...(installedBrowser ? { executablePath: installedBrowser } : {}) });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await loadEditor(page);
    await page.evaluate(() => {
      window.projectExtra = { blocks: [{ id: 'server-block' }] };
      window.AdminDraftRecovery.registerAdapter('project', {
        capture: () => window.projectExtra,
        restore: (value) => { window.projectExtra = value; }
      });
      window.AdminDraftRecovery.setContext('project', 'p-1');
    });

    await page.locator('#title').fill('Recovered project title');
    await page.evaluate(() => { window.projectExtra = { blocks: [{ id: 'draft-block' }] }; });
    await page.locator('#description').fill('Recovered description');
    await page.waitForTimeout(650);

    const stored = await page.evaluate(() => {
      const key = Object.keys(sessionStorage).find((item) => item.includes(':project:'));
      return { key, value: key ? JSON.parse(sessionStorage.getItem(key)) : null };
    });
    assert.ok(stored.key, 'project recovery key should be stored');
    assert.equal(stored.key.includes('user-a'), false, 'storage key should not expose the user ID');
    assert.equal(stored.key.includes('p-1'), false, 'storage key should not expose the record ID');
    assert.equal(stored.value.snapshot.fields.title.value, 'Recovered project title');
    assert.equal(stored.value.snapshot.fields.projectSecret, undefined, 'password fields must never be stored');
    assert.equal(stored.value.snapshot.fields.coverUpload, undefined, 'file inputs must never be stored');
    assert.deepEqual(stored.value.snapshot.extra, { blocks: [{ id: 'draft-block' }] });

    await page.reload();
    await page.addScriptTag({ path: recoveryScript });
    await page.evaluate(() => {
      window.projectExtra = { blocks: [{ id: 'server-block' }] };
      window.AdminDraftRecovery.registerAdapter('project', {
        capture: () => window.projectExtra,
        restore: (value) => { window.projectExtra = value; }
      });
      window.AdminDraftRecovery.setContext('project', 'p-1');
    });
    await assert.doesNotReject(() => page.locator('#projectForm .admin-draft-recovery:not(.hidden)').waitFor());
    await page.locator('#projectForm [data-draft-restore]').click();
    assert.equal(await page.locator('#title').inputValue(), 'Recovered project title');
    assert.equal(await page.locator('#description').inputValue(), 'Recovered description');
    assert.deepEqual(await page.evaluate(() => window.projectExtra), { blocks: [{ id: 'draft-block' }] });
    assert.equal(await page.evaluate(() => window.AdminDraftRecovery.isDirty('project')), true);

    let dialogSeen = false;
    page.once('dialog', async (dialog) => {
      dialogSeen = true;
      await dialog.dismiss();
    });
    await page.locator('#leave').click();
    assert.equal(dialogSeen, true, 'navigation should ask before leaving dirty editors');
    assert.match(page.url(), /editor-user-a$/);

    await page.evaluate(() => window.AdminDraftRecovery.markSaved('project'));
    assert.equal(await page.evaluate(() => window.AdminDraftRecovery.isDirty('project')), false);
    assert.equal(await page.evaluate(() => Object.keys(sessionStorage).some((key) => key.includes(':project:'))), false);

    await page.locator('#contentTitle').fill('Draft journal title');
    await page.locator('#contentSlug').fill('custom-draft-slug');
    await page.locator('#contentBody').fill('Recovered journal body');
    await page.waitForTimeout(650);
    assert.equal(await page.evaluate(() => Object.keys(sessionStorage).some((key) => key.includes(':content:'))), true);

    await page.reload();
    await page.addScriptTag({ path: recoveryScript });
    await page.evaluate(() => window.AdminDraftRecovery.setContext('content', 'c-1'));
    await page.locator('#contentForm [data-draft-restore]').click();
    assert.equal(await page.locator('#contentTitle').inputValue(), 'Draft journal title');
    assert.equal(await page.locator('#contentSlug').inputValue(), 'custom-draft-slug');
    assert.equal(await page.locator('#contentBody').inputValue(), 'Recovered journal body');

    await page.unrouteAll({ behavior: 'wait' });
    await loadEditor(page, 'user-b');
    await page.evaluate(() => window.AdminDraftRecovery.setContext('content', 'c-1'));
    assert.equal(await page.locator('#contentTitle').inputValue(), 'Server journal');
    assert.equal(await page.locator('#contentForm .admin-draft-recovery').evaluate((node) => node.classList.contains('hidden')), true);
    assert.equal(await page.evaluate(() => Object.keys(sessionStorage).some((key) => key.includes(':content:'))), false, 'switching users in one tab removes the prior user recovery copy');
  } finally {
    await context.close();
    await browser.close();
  }
});
