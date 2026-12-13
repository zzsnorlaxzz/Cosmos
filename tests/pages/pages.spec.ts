import { test, expect } from '@playwright/test';
import { demoBundle } from '../../src/data/demo';
import { readFile } from 'node:fs/promises';

test('published HTML boots without API, mobile uses 2D, search and filters work', async ({ page }, info) => {
  const errors: string[] = [], bad: string[] = [], api: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) bad.push(r.url()); });
  page.on('request', r => { if (new URL(r.url()).pathname.includes('/api/')) api.push(r.url()); });
  await page.goto('./');
  await expect(page.getByTestId('data-source')).toContainText('가상 예제');
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '7');
  await expect(page.getByTestId('graph-canvas').locator('canvas')).toBeVisible();
  if (info.project.name === 'mobile') {
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-mode', '2d');
    await page.getByRole('button', { name: '필터 열기' }).click(); await expect(page.getByRole('complementary', { name: '필터', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '필터 닫기' }).click();
  }
  await page.getByRole('textbox', { name: '노드 검색' }).fill('가상 열매'); await page.locator('.search-results button').first().click();
  await expect(page.getByTestId('selected-title')).toHaveText('가상 열매'); await expect(page.locator('.katex').first()).toBeVisible();
  await page.getByRole('button', { name: '선택 해제' }).click(); await page.waitForTimeout(1500);
  await page.screenshot({ path: `local/pages-${info.project.name}.png`, fullPage: true });
  expect(errors).toEqual([]); expect(bad).toEqual([]); expect(api).toEqual([]);
});

test('private Markdown is imported in browser, export/download roundtrip, invalid JSON keeps graph', async ({ page }) => {
  const writes: string[] = []; page.on('request', r => { if (!['GET', 'HEAD'].includes(r.method())) writes.push(r.url()); });
  await page.goto('./'); await page.getByRole('button', { name: '내 노트', exact: true }).click();
  await page.getByTestId('notes-input').setInputFiles([
    { name: '가상기초.md', mimeType: 'text/markdown', buffer: Buffer.from('---\n유형: 가상\n학년: 초3\n성취기준: [가상]\n---\n설명') },
    { name: '가상후속.md', mimeType: 'text/markdown', buffer: Buffer.from('## 선수\n- [[가상기초]] (필수)') },
  ]);
  await expect(page.getByTestId('data-source')).toContainText('내 노트'); await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '2');
  await page.getByRole('textbox', { name: '노드 검색' }).fill('가상후속'); await page.locator('.search-results button').first().click();
  await expect(page.locator('.node-metrics strong').first()).toContainText('1'); await page.getByRole('button', { name: '선택 해제' }).click();
  await page.getByRole('button', { name: '내 노트', exact: true }).click();
  const download = page.waitForEvent('download'); await page.getByRole('button', { name: /내 노트 묶음 내려받기/ }).click();
  const file = await download; expect(file.suggestedFilename()).toBe('cosmos-my-notes.json');
  const path = await file.path(); await page.getByTestId('notes-input').setInputFiles({ name: file.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(path!) });
  await expect(page.getByRole('dialog', { name: '내 노트 불러오기' })).not.toBeVisible();
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '2');
  await page.getByRole('button', { name: '내 노트', exact: true }).click();
  await page.getByTestId('notes-input').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByRole('alert').last()).toContainText('Cosmos 노트 묶음'); await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '2');
  await page.getByRole('button', { name: '노트 창 닫기' }).click();
  await page.reload(); await expect(page.getByTestId('data-source')).toContainText('가상 예제'); expect(writes).toEqual([]);
});

test('portable JSON accepts metadata, rejects duplicates without erasing current graph', async ({ page }) => {
  await page.goto('./'); await page.getByRole('button', { name: '내 노트', exact: true }).click();
  await page.getByTestId('notes-input').setInputFiles({ name: 'example.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(demoBundle)) });
  await expect(page.getByTestId('data-source')).toContainText('내 노트');
  await page.getByRole('button', { name: '내 노트', exact: true }).click();
  const broken = { ...demoBundle, notes: [demoBundle.notes[0], demoBundle.notes[0]] };
  await page.getByTestId('notes-input').setInputFiles({ name: 'duplicate.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(broken)) });
  await expect(page.getByRole('alert').last()).toContainText('같은 경로'); await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '7');
});
