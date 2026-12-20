import {test,expect} from '@playwright/test';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR42mNk+M/wn4GBgYGJAQoAHgQCAZ6eipQAAAAASUVORK5CYII=','base64');

for(const width of [390,1440])test(`media optimizer creates and uploads a separate copy at ${width}`,async({page})=>{
  await page.setViewportSize({width,height:850});
  let upload;
  await page.route('**/api/admin/media/upload',async route=>{upload={headers:route.request().headers(),body:route.request().postDataBuffer().length};await route.fulfill({status:201,json:{media:{id:'optimized',url:'/uploads/new.webp'}}})});
  await page.goto('/admin.html');

  await page.evaluate(()=>window.MediaOptimizer.open());
  const dialog=page.locator('#mediaOptimizerDialog');await expect(dialog).toBeVisible();
  await dialog.locator('input[type=file]').setInputFiles({name:'transparent.png',mimeType:'image/png',buffer:png});
  await expect(dialog.locator('[data-opt-upload]')).toBeEnabled();await expect(dialog.locator('[data-opt-source]')).toBeVisible();await expect(dialog.locator('[data-opt-preview]')).toBeVisible();
  await dialog.locator('[data-opt-upload]').click();await expect(dialog.locator('.media-opt-status')).toContainText('original is unchanged');
  expect(upload.headers['content-type']).toBe('image/webp');expect(upload.headers['x-filename']).toContain('transparent-optimized.webp');expect(upload.body).toBeGreaterThan(0);
  expect(await dialog.evaluate(node=>node.scrollWidth-node.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:`test-results/media-optimize-${width}.png`});
  await dialog.locator('[data-opt-close]').click();await expect(dialog).toBeHidden();
});

test('media optimizer rejects unsupported and oversized inputs without uploading',async({page})=>{
  await page.goto('/admin.html');await page.evaluate(()=>window.MediaOptimizer.open());
  const dialog=page.locator('#mediaOptimizerDialog'),input=dialog.locator('input[type=file]');
  await input.setInputFiles({name:'motion.gif',mimeType:'image/gif',buffer:Buffer.from('GIF89a')});await expect(dialog.locator('.media-opt-status')).toContainText('Animated');await expect(dialog.locator('[data-opt-upload]')).toBeDisabled();
  await input.setInputFiles({name:'huge.jpg',mimeType:'image/jpeg',buffer:Buffer.alloc(25*1024*1024+1)});await expect(dialog.locator('.media-opt-status')).toContainText('larger than 25 MB');
});
