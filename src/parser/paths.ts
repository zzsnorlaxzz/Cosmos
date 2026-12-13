/** POSIX-style helpers shared by Node and the browser. */
export const normalizePath = (value: string) => value.replace(/\\/g, '/').normalize('NFC');
export const basename = (value: string) => normalizePath(value).split('/').pop()!.replace(/\.md$/i, '');
export const dirname = (value: string) => normalizePath(value).split('/').slice(0, -1).join('/');
export function joinPath(...values: string[]) {
  const parts: string[] = [];
  for (const part of normalizePath(values.join('/')).split('/')) {
    if (!part || part === '.') continue;
    if (part === '..' && parts.length && parts.at(-1) !== '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}
export function absoluteNotePath(root: string, relative: string) {
  return `${normalizePath(root).startsWith('/') ? '/' : ''}${joinPath(root, relative)}`;
}
