import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadConfig, projectRoot } from '../server/config';
import { hashVault } from '../server/reader';
const { vaultPath } = await loadConfig();
const current = await hashVault(vaultPath);
const baselineFile = path.join(projectRoot, 'local/vault-before.json');
if (process.argv.includes('--baseline')) {
  // Exclusive creation prevents accidentally replacing the original baseline.
  await writeFile(baselineFile, JSON.stringify(current, null, 2), { flag: 'wx' });
  console.log(`기준 해시 저장: ${Object.keys(current).length}개 파일`);
} else {
  const previous: Record<string, string> = JSON.parse(await readFile(baselineFile, 'utf8'));
  const changed = [...new Set([...Object.keys(previous), ...Object.keys(current)])].filter(key => previous[key] !== current[key]);
  const result = { checkedAt: new Date().toISOString(), before: Object.keys(previous).length, after: Object.keys(current).length, changed };
  await writeFile(path.join(projectRoot, 'local/hash-verification.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  if (changed.length) process.exitCode = 1;
}
