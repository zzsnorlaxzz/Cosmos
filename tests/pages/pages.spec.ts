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
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-mode', '2d');
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-layout', 'free');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  if (info.project.name === 'mobile') {
    await page.getByRole('button', { name: '필터 열기' }).click(); await expect(page.getByRole('complementary', { name: '필터', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '필터 닫기' }).click();
  }
  await page.getByRole('textbox', { name: '노드 검색' }).fill('가상 열매'); await page.locator('.search-results button').first().click();
  await expect(page.getByTestId('selected-title')).toHaveText('가상 열매'); await expect(page.locator('.katex').first()).toBeVisible();
  const nearby = page.getByRole('button', { name: '주변 그래프' });
  await nearby.click();
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '4');
  await page.getByRole('combobox', { name: '주변 그래프 범위' }).selectOption('2');
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '6');
  await page.getByRole('combobox', { name: '그래프 배치' }).selectOption('layers');
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-layout', 'layers');
  await nearby.click();
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '7');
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

test('folder workspace creates and edits Markdown, keeping an outside change intact', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The local folder picker is a desktop feature.');
  // Supply a real browser file-system directory without opening the native picker dialog.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: async () => (await navigator.storage.getDirectory()).getDirectoryHandle('work', { create: true }),
    });
  });
  const writes: string[] = [];
  page.on('request', request => {
    if (!['GET', 'HEAD'].includes(request.method())) writes.push(request.url());
  });

  async function openFolder() {
    await page.getByRole('button', { name: '2D', exact: true }).click();
    await page.getByRole('button', { name: '내 노트', exact: true }).click();
    await page.getByRole('button', { name: '작업 폴더 열기' }).click();
    await expect(page.getByTestId('data-source')).toContainText('work');
  }

  async function readNote() {
    return page.evaluate(async () => {
      const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('work');
      const note = await directory.getFileHandle('첫 개념.md');
      return (await note.getFile()).text();
    });
  }

  await page.goto('./');
  await openFolder();
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '0');
  await page.getByRole('button', { name: '개념 추가' }).click();
  await page.getByRole('textbox', { name: '제목', exact: true }).fill('첫 개념');
  const description = page.getByRole('textbox', { name: '개념 설명' });
  await description.fill('가상 내용 ');
  await description.press('End');
  await description.press('Control+Shift+E');
  const formula = page.getByRole('dialog', { name: /^수식 (입력|수정)$/ });
  await formula.getByRole('textbox', { name: 'LaTeX 수식' }).fill('\\frac{1}{2}');
  await expect(formula.locator('.katex')).toBeVisible();
  await formula.getByRole('button', { name: '수식 삽입' }).click();
  const inline = description.getByRole('button', { name: '수식 수정: \\frac{1}{2}', exact: true });
  await expect(inline.locator('.katex')).toBeVisible();
  await page.getByRole('button', { name: '수식', exact: true }).click();
  await formula.getByRole('textbox', { name: 'LaTeX 수식' }).fill('x^2');
  await formula.getByRole('checkbox', { name: '별도 줄에 표시' }).check();
  await formula.getByRole('button', { name: '수식 삽입' }).click();
  const display = description.getByRole('button', { name: '수식 수정: x^2', exact: true });
  await expect(display.locator('.katex-display')).toBeVisible();
  await display.click();
  await expect(formula.getByRole('textbox', { name: 'LaTeX 수식' })).toHaveValue('x^2');
  await expect(formula.getByRole('checkbox', { name: '별도 줄에 표시' })).toBeChecked();
  await formula.getByRole('textbox', { name: 'LaTeX 수식' }).fill('x^3');
  await formula.getByRole('button', { name: '수식 적용' }).click();
  const updated = description.getByRole('button', { name: '수식 수정: x^3', exact: true });
  await expect(updated).toBeVisible();
  await description.press('Control+z');
  await expect(display).toBeVisible();
  await description.press('Control+y');
  await expect(updated).toBeVisible();
  await page.getByRole('button', { name: '폴더에 저장' }).click();
  await expect(page.getByRole('status')).toHaveText('폴더에 저장됨');
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '1');
  expect(await readNote()).toBe('---\n제목: 첫 개념\n---\n가상 내용 $\\frac{1}{2}$\n\n$$\nx^3\n$$');
  await page.getByRole('button', { name: '편집 닫기' }).click();

  await page.reload();
  await openFolder();
  await page.getByRole('textbox', { name: '노드 검색' }).fill('첫 개념');
  await page.locator('.search-results button').first().click();
  await expect(page.locator('.details-panel .katex')).toHaveCount(2);
  await page.getByRole('button', { name: '개념 편집', exact: true }).click();
  await expect(description.getByRole('button', { name: '수식 수정: x^3', exact: true })).toBeVisible({ timeout: 15000 });
  await expect(inline.locator('.katex')).toBeVisible();
  const panel = page.getByRole('complementary', { name: '개념 편집' });
  const originalWidth = (await panel.boundingBox())!.width;
  await page.getByRole('button', { name: '편집창 넓히기' }).click();
  expect((await panel.boundingBox())!.width).toBeGreaterThan(originalWidth);
  await page.getByRole('button', { name: '기본 크기로 돌아가기' }).click();
  await page.getByRole('button', { name: '원문 보기' }).click();
  const markdown = page.getByRole('textbox', { name: 'Markdown 원문' });
  await markdown.fill('# 바뀐 제목');
  await markdown.press('Control+s');
  await expect(page.getByRole('status')).toHaveText('폴더에 저장됨');
  expect(await readNote()).toBe('# 바뀐 제목');

  await page.evaluate(async () => {
    const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('work');
    const note = await directory.getFileHandle('첫 개념.md');
    const writable = await note.createWritable();
    await writable.write('# 외부 수정');
    await writable.close();
  });
  await markdown.fill('# 브라우저 수정');
  await page.getByRole('button', { name: '폴더에 저장' }).click();
  await expect(page.getByRole('alert')).toContainText('다른 곳에서 파일이 수정');
  await expect(markdown).toHaveValue('# 브라우저 수정');
  expect(await readNote()).toBe('# 외부 수정');
  expect(writes).toEqual([]);
});

test('links a new concept through search and the graph, then reloads saved relationships', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The local folder picker is a desktop feature.');
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: async () => {
        const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('links', { create: true });
        const file = await directory.getFileHandle('기초.md', { create: true });
        if (!(await file.getFile()).size) {
          const writable = await file.createWritable();
          await writable.write('# 기초 개념');
          await writable.close();
        }
        return directory;
      },
    });
  });
  await page.goto('./');
  await page.getByRole('button', { name: '2D', exact: true }).click();
  await page.getByRole('button', { name: '내 노트', exact: true }).click();
  await page.getByRole('button', { name: '작업 폴더 열기' }).click();
  const canvas = page.getByTestId('graph-canvas').locator('canvas');
  await canvas.waitFor();
  await page.getByRole('button', { name: '개념 추가' }).click();
  await page.getByRole('textbox', { name: '제목', exact: true }).fill('후속 개념');
  const chooser = page.getByRole('region', { name: '개념 연결' });
  const kind = chooser.getByRole('combobox', { name: '연결 종류' });
  await chooser.getByRole('textbox', { name: '연결할 개념 검색' }).fill('기초');
  await chooser.getByRole('button', { name: '기초 개념 기초.md' }).click();
  await expect(chooser.getByRole('list', { name: '필수 선수 목록' })).toContainText('기초 개념');

  await kind.selectOption('reference');
  await chooser.getByRole('button', { name: '그래프에서 선택' }).click();
  await expect(page.getByText('그래프에서 연결할 개념을 누르세요.')).toBeVisible();
  // With one foundation node, fit puts it in the canvas center.
  await expect(async () => {
    const rect = await canvas.boundingBox();
    expect(rect).not.toBeNull();
    await page.mouse.move(rect!.x + rect!.width / 2, rect!.y + rect!.height / 2);
    await page.mouse.click(rect!.x + rect!.width / 2, rect!.y + rect!.height / 2);
    await expect(chooser.getByRole('list', { name: '일반 참조 목록' })).toContainText('기초 개념', { timeout: 500 });
  }).toPass({ timeout: 10000 });
  await page.getByRole('button', { name: '폴더에 저장' }).click();
  await expect(page.getByRole('status')).toHaveText('폴더에 저장됨');
  await page.getByRole('button', { name: '편집 닫기' }).click();
  await expect(page.getByTestId('selected-title')).toHaveText('후속 개념');
  await expect(page.getByRole('button', { name: '기초 개념', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '개념 편집', exact: true }).click();
  await kind.selectOption('reference');
  await expect(chooser.getByRole('list', { name: '일반 참조 목록' })).toContainText('기초 개념');
  await chooser.getByRole('button', { name: '기초 개념 연결 해제' }).click();
  await expect(chooser.getByRole('list', { name: '일반 참조 목록' })).toHaveCount(0);
  await page.getByRole('button', { name: '폴더에 저장' }).click();
  await expect(page.getByRole('status')).toHaveText('폴더에 저장됨');
  const saved = await page.evaluate(async () => {
    const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('links');
    const file = await directory.getFileHandle('후속 개념.md');
    return (await file.getFile()).text();
  });
  expect(saved).toContain('## 선수');
  expect(saved).toContain('(필수)');
  expect(saved).not.toContain('## 참조');
});

test('edits an imported note without folder permission and downloads the updated Markdown', async ({ page }, info) => {
  await page.goto('./');
  await page.getByRole('button', { name: '2D', exact: true }).click();
  await page.getByRole('button', { name: '내 노트', exact: true }).click();
  await page.getByTestId('notes-input').setInputFiles({
    name: '가상노트.md', mimeType: 'text/markdown', buffer: Buffer.from('# 기존 개념\n\n기존 내용 $x^2$.'),
  });
  await page.getByRole('textbox', { name: '노드 검색' }).fill('기존 개념');
  await page.locator('.search-results button').first().click();
  await page.getByRole('button', { name: '개념 편집', exact: true }).click();
  const description = page.getByRole('textbox', { name: '개념 설명' });
  await description.getByRole('button', { name: '수식 수정: x^2', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '수식 수정' });
  const field = dialog.getByRole('textbox', { name: 'LaTeX 수식' });
  await expect(field).toHaveValue('x^2');
  expect((await dialog.boundingBox())!.width).toBeGreaterThan(info.project.name === 'mobile' ? 300 : 600);
  expect((await dialog.boundingBox())!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await field.fill('x^4');
  if (info.project.name === 'mobile') await dialog.getByRole('button', { name: '수식 적용' }).click();
  else await field.press('Control+Enter');
  await expect(dialog).not.toBeVisible();
  await expect(description.getByRole('button', { name: '수식 수정: x^4', exact: true })).toBeVisible();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Markdown 내려받기', exact: true }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe('가상노트.md');
  expect(await readFile((await download.path())!, 'utf8')).toBe('# 기존 개념\n\n기존 내용 $x^4$.');
});

test('shows Obsidian properties and edits a legacy prerequisite without discarding its rationale', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: '내 노트', exact: true }).click();
  const githubLink = await page.getByRole('link', { name: /GitHub에서 내 노트 보기/ }).getAttribute('href');
  const loginUrl = new URL(githubLink!);
  expect(loginUrl.origin + loginUrl.pathname).toBe('https://github.com/login');
  expect(loginUrl.searchParams.get('return_to')).toBe('/zzsnorlaxzz/Cosmos_Private/blob/main/graphs/README.md');

  await page.getByTestId('notes-input').setInputFiles([
    { name: 'Foundation.md', mimeType: 'text/markdown', buffer: Buffer.from('# Foundation\n기초 설명') },
    { name: 'Topic.md', mimeType: 'text/markdown', buffer: Buffer.from(
      '---\n유형: 지식·이해\n학년: 중3\n성취기준: [가상-01]\n---\n본문\n\n## 선수\n- [[Foundation]] (필수) — 연결 근거\n') },
  ]);
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-layout', 'grades');
  const view = page.getByRole('combobox', { name: '개념 보기' });
  await view.selectOption('list');
  await expect(page.getByLabel('노트 목록', { exact: true })).toContainText('계층 1');
  await view.selectOption('table');
  const table = page.getByRole('table');
  await expect(table.getByRole('columnheader', { name: '성취기준' })).toBeVisible();
  await table.getByRole('button', { name: 'Topic', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Obsidian 속성' })).toContainText('가상-01');
  await page.getByRole('button', { name: '계층 수정' }).click();
  const connections = page.getByRole('region', { name: '개념 연결' });
  await expect(connections).toBeFocused();
  await connections.getByRole('button', { name: '권장으로' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Markdown 내려받기' }).click();
  const saved = await (await download).path();
  expect(await readFile(saved, 'utf8')).toContain('[[Foundation]] (권장) — 연결 근거');
  await expect(table.getByRole('row').filter({ hasText: 'Topic' }).getByRole('cell').first()).toHaveText('0');
});