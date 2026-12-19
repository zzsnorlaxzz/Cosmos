import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FieldMapping } from '../src/types';
export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function loadConfig() {
  let config;
  try { config = JSON.parse(await readFile(path.join(projectRoot, 'config/local.json'), 'utf8')); }
  catch { throw new Error('config/local.json이 필요합니다. config/local.example.json을 복사하고 vaultPath를 설정하세요.'); }
  if (typeof config.vaultPath !== 'string' || !path.isAbsolute(config.vaultPath)) throw new Error('vaultPath는 절대 경로여야 합니다.');
  const port = Number(config.port ?? 4317);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('port 범위: 1024–65535');
  const mappingPath = config.mappingPath ?? 'config/fields.json';
  const mapping: FieldMapping = JSON.parse(await readFile(path.resolve(projectRoot, mappingPath), 'utf8'));
  return { vaultPath: config.vaultPath as string, port, mapping };
}
