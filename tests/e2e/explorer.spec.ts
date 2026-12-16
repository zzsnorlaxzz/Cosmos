import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import type { GraphData } from '../../src/types';
import { buildGraph } from '../../src/graph/builder';
import { parseNote } from '../../src/parser/markdown';
import mapping from '../../config/fields.json' with { type: 'json' };

test('실제 Vault: 3D/2D, 검색, 선택 보존, 필터, 진단, 설정, 새로고침', async ({ page, request }) => {
  const errors: string[] = [], external: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => { if (/^https?:/.test(req.url()) && !req.url().startsWith('http://127.0.0.1:4317')) external.push(req.url()); });
  const started = Date.now();
  const res = await request.get('/api/graph'); expect(res.ok()).toBeTruthy(); const graph: GraphData = await res.json();
  expect(graph.nodes.length).toBeGreaterThan(0);
  await page.goto('/');
  const canvas = page.getByTestId('graph-canvas');
  await expect(canvas).toHaveAttribute('data-node-count', String(graph.nodes.length));
  await expect(canvas).toHaveAttribute('data-mode', '2d');
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(canvas).toHaveAttribute('data-mode', '3d'); await expect(canvas.locator('canvas')).toBeVisible();
  const canvasReadyMs = Date.now() - started;
  await page.waitForTimeout(1800);
  const frames = await page.evaluate(async () => {
    const times: number[] = []; let previous = 0;
    await new Promise<void>(resolve => { const sample = (now: number) => { if (previous) times.push(now - previous); previous = now; if (times.length < 45) requestAnimationFrame(sample); else resolve(); }; requestAnimationFrame(sample); });
    times.sort((a,b) => a-b); return { samples: times.length, medianMs: times[Math.floor(times.length / 2)], p95Ms: times[Math.floor(times.length * 0.95)] };
  });
  const perf = { nodeCount: graph.nodes.length, edgeCount: graph.edges.length, canvasReadyMs, animationFrameScheduling: frames, environment: 'Headless Chrome / SwiftShader / 1440x1000', note: 'rAF scheduling cadence; not a GPU draw-call or hardware FPS benchmark.' };
  await writeFile('local/render-performance.json', JSON.stringify(perf, null, 2)); console.log(JSON.stringify(perf));
  await page.screenshot({ path: 'local/explorer-3d.png', fullPage: true });
  const candidate = graph.nodes.find(n => n.depth !== null && n.depth >= 2)!;
  await page.getByRole('textbox', { name: '노드 검색' }).fill(candidate.title);
  await page.locator('.search-results button').filter({ hasText: candidate.relativePath }).first().click();
  await expect(page.getByTestId('selected-title')).toHaveText(candidate.title);
  await expect(page.getByRole('link', { name: 'Obsidian에서 열기' })).toHaveAttribute('href', candidate.obsidianUri);
  await page.getByRole('button', { name: '2D', exact: true }).click();
  await expect(canvas).toHaveAttribute('data-mode', '2d'); await expect(page.getByTestId('selected-title')).toHaveText(candidate.title);
  const level = page.locator('.node-metrics strong').first(); await expect(level).toContainText(String(candidate.depth));
  await page.getByLabel('학교급', { exact: true }).selectOption(candidate.schoolLevel!);
  await expect(level).toContainText(String(candidate.depth));
  await expect(canvas).toHaveAttribute('data-node-count', String(graph.nodes.filter(n => n.schoolLevel === candidate.schoolLevel).length));
  await page.getByRole('button', { name: '초기화', exact: true }).click();
  await page.getByRole('button', { name: '원문 보기' }).click(); await expect(page.locator('.markdown h2').first()).toBeVisible();
  await page.waitForTimeout(1300); await page.screenshot({ path: 'local/explorer-2d-selected.png', fullPage: true });
  await page.getByRole('button', { name: '설정', exact: true }).click();
  await page.getByRole('slider', { name: '계층 간격' }).fill('110');
  await page.getByRole('button', { name: '설정 닫기' }).click();
  await page.reload(); await page.getByRole('button', { name: '설정', exact: true }).click();
  await expect(page.getByRole('slider', { name: '계층 간격' })).toHaveValue('110');
  await page.getByRole('slider', { name: '계층 간격' }).fill('90'); await page.getByRole('button', { name: '설정 닫기' }).click();
  await page.getByRole('button', { name: /진단 \d/ }).click(); await expect(page.getByRole('dialog', { name: '데이터 진단' })).toBeVisible();
  const diagnosticButtons = page.locator('.diagnostic-list button');
  if (graph.diagnostics.length) { await diagnosticButtons.first().click(); await expect(page.getByTestId('selected-title')).toBeVisible(); }
  else await page.getByRole('button', { name: '진단 닫기' }).click();
  await page.getByRole('button', { name: 'Vault 새로고침' }).click(); await expect(page.getByRole('button', { name: 'Vault 새로고침' })).toBeEnabled();
  await page.getByRole('textbox', { name: '노드 검색' }).fill('___없는가상검색어___'); await expect(page.getByText('검색 결과가 없습니다.')).toBeVisible();
  expect(errors).toEqual([]); expect(external).toEqual([]);
});

test('가상 데이터: 순환·누락과 정상 그래프 공존, Markdown/LaTeX, 숨겨진 선택 유지', async ({ page }) => {
  const notes = [
    parseNote('기초.md', '---\n유형: 가상\n성취기준: [가상]\n---\n수식 $a^2+b^2=c^2$.\n\n$$\\frac{1}{2}$$\n## 선수', mapping),
    parseNote('후속.md', '## 선수\n- [[기초]] (필수)', mapping),
    parseNote('순환A.md', '## 선수\n- [[순환B]] (필수)', mapping),
    parseNote('순환B.md', '## 선수\n- [[순환A]] (필수)', mapping),
    parseNote('누락.md', '## 선수\n- [[가상없음]] (필수)', mapping),
  ];
  const graph = buildGraph(notes, 'C:/fictional-vault');
  await page.route('**/api/graph', route => route.fulfill({ json: graph })); await page.goto('/');
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-node-count', '5');
  await page.getByRole('textbox', { name: '노드 검색' }).fill('기초'); await page.locator('.search-results button').first().click();
  await expect(page.locator('.katex').first()).toBeVisible(); await expect(page.getByText('학년 미상', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: '노드 검색' }).fill('후속'); await page.locator('.search-results button').first().click();
  await page.getByRole('slider', { name: '최대 계층' }).fill('0'); await expect(page.getByText(/선택한 개념이 현재 필터/)).toBeVisible();
  await expect(page.getByTestId('selected-title')).toHaveText('후속');
  await page.getByRole('button', { name: /진단 \d/ }).click(); await expect(page.getByRole('dialog')).toBeVisible();
  await page.locator('.diagnostic-list button').filter({ hasText: '직접 선수 관계 순환' }).first().click();
  await expect(page.locator('.warning-chip')).toHaveText('순환');
});

test('API는 교차 출처와 잘못된 호스트 차단, 캐시 금지', async ({ request }) => {
  const res = await request.get('/api/graph'); expect(res.headers()['cache-control']).toBe('no-store');
  expect((await request.get('/api/graph', { headers: { Origin: 'https://example.com' } })).status()).toBe(403);
  expect((await request.get('/api/graph', { headers: { Host: 'evil.example:4317' } })).status()).toBe(403);
  expect((await request.post('/api/refresh', { headers: { Origin: 'https://example.com' } })).status()).toBe(403);
});

test('WebGL 불가 환경에서도 2D로 복구', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, contextId: string, options?: unknown) {
      if (contextId.toLowerCase().includes('webgl') || contextId === 'experimental-webgl') return null;
      return original.call(this, contextId as '2d', options as CanvasRenderingContext2DSettings);
    } as typeof original;
  });
  await page.goto('/');
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await page.getByRole('button', { name: '2D로 보기' }).click();
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-mode', '2d');
  await expect(page.getByTestId('graph-canvas').locator('canvas')).toBeVisible();
});
