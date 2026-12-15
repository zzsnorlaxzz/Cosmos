import { MAX_BYTES, MAX_NOTES, validateNotes, type NoteFile } from './portable';
import { normalizePath } from '../parser/paths';

type DirectoryEntries = FileSystemDirectoryHandle & {
  values(): AsyncIterable<FileSystemDirectoryHandle | FileSystemFileHandle>;
};
type FolderPicker = (options: { mode: 'readwrite'; id: string }) => Promise<FileSystemDirectoryHandle>;

const folderPicker = () => (window as Window & { showDirectoryPicker?: FolderPicker }).showDirectoryPicker;
export const canOpenLocalFolder = () => window.isSecureContext && typeof folderPicker() === 'function';

export function pickLocalFolder() {
  const pick = folderPicker();
  if (!pick) throw new Error('폴더 편집은 데스크톱 Chrome 또는 Edge에서 열어 주세요.');
  return pick.call(window, { mode: 'readwrite', id: 'cosmos-workspace' });
}

interface LocalNote extends NoteFile {
  handle: FileSystemFileHandle;
}

export async function readLocalFolder(directory: FileSystemDirectoryHandle) {
  const notes: LocalNote[] = [];
  let bytes = 0;
  async function walk(folder: DirectoryEntries, parent: string) {
    for await (const entry of folder.values()) {
      if (entry.name.startsWith('.')) continue;
      const path = parent + entry.name;
      if (entry.kind === 'directory') {
        await walk(entry as DirectoryEntries, path + '/');
      } else if (/\.md$/i.test(entry.name)) {
        const handle = entry as FileSystemFileHandle;
        const file = await handle.getFile();
        bytes += file.size;
        if (notes.length >= MAX_NOTES || bytes > MAX_BYTES) {
          throw new Error('작업 폴더는 Markdown 2,000개 · 20MB까지 열 수 있습니다.');
        }
        notes.push({ relativePath: normalizePath(path), markdown: await readMarkdown(file), handle });
      }
    }
  }
  await walk(directory as DirectoryEntries, '');
  if (notes.length) validateNotes(notes);
  return notes;
}

async function readMarkdown(file: File) {
  if (file.size > MAX_BYTES) throw new Error('Markdown 파일이 20MB를 초과합니다.');
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
  } catch (error) {
    if (error instanceof TypeError) throw new Error(`${file.name} 파일을 UTF-8 Markdown으로 읽을 수 없습니다.`);
    throw error;
  }
}

export function markdownFilename(input: string) {
  const stem = input.normalize('NFC').trim().replace(/\.md$/i, '').trim();
  if (!stem || stem.startsWith('.') || /[<>:"/\\|?*\x00-\x1f\x7f]/.test(stem) || /[. ]$/.test(stem)
    || /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(stem)
    || new TextEncoder().encode(stem).length > 240) {
    throw new Error('파일 이름을 확인하세요. 폴더 경로와 특수 문자는 사용할 수 없습니다.');
  }
  return stem + '.md';
}

const changed = () => new Error('다른 곳에서 파일이 수정되었습니다. 편집 내용을 복사한 뒤 폴더를 새로고침하세요.');

export async function writeLocalNote(directory: FileSystemDirectoryHandle, note: NoteFile, previous?: LocalNote) {
  const save = async () => {
    let handle = previous?.handle;
    if (!handle) {
      const target = note.relativePath.toLocaleLowerCase();
      for await (const entry of (directory as DirectoryEntries).values()) {
        if (normalizePath(entry.name).toLocaleLowerCase() === target) {
          throw new Error('같은 이름의 파일이 있습니다. 다른 이름으로 저장하세요.');
        }
      }
      handle = await directory.getFileHandle(note.relativePath, { create: true });
    }
    const check = async () => {
      if (await readMarkdown(await handle.getFile()) !== (previous?.markdown ?? '')) throw changed();
    };
    await check();
    const writable = await handle.createWritable({ mode: 'exclusive' } as FileSystemCreateWritableOptions);
    try {
      await writable.write(note.markdown);
      await check();
      await writable.close();
    } catch (error) {
      await writable.abort().catch(() => {});
      throw error;
    }
    return { ...note, handle };
  };
  // Also serializes tabs on browsers that ignore createWritable's exclusive mode.
  return navigator.locks
    ? navigator.locks.request(`cosmos-file:${directory.name}/${note.relativePath.toLocaleLowerCase()}`, save)
    : save();
}
