import { useRef } from 'react';
import { X, FileUp, FolderOpen, Download, Orbit } from 'lucide-react';
import type { DataSource } from '../hooks/useGraph';
interface Props { source: DataSource; loading: boolean; error: string; onClose: () => void; onFiles: (files: File[]) => Promise<boolean>; onExport: () => Promise<boolean>; onDemo: () => void; }
export default function DataPanel({ source, loading, error, onClose, onFiles, onExport, onDemo }: Props) {
  const files = useRef<HTMLInputElement>(null), folder = useRef<HTMLInputElement>(null);
  async function read(input: HTMLInputElement) { const chosen = [...input.files ?? []]; input.value = ''; if (chosen.length && await onFiles(chosen)) onClose(); }
  return <div className="modal-backdrop" onClick={onClose}><section className="data-modal" role="dialog" aria-modal="true" aria-label="내 노트 불러오기" onClick={e => e.stopPropagation()}>
    <div className="panel-title"><span><FolderOpen size={16}/>내 노트 불러오기</span><button className="icon-button" aria-label="노트 창 닫기" onClick={onClose}><X size={17}/></button></div>
    <div className="data-content"><h2>내 기기에서, 내 노트로.</h2><p>Markdown 노트나 Cosmos JSON 묶음을 선택하세요.<br/>파일은 이 브라우저 안에서만 읽으며 서버에 업로드하지 않습니다.</p>
      <input ref={files} data-testid="notes-input" type="file" accept=".md,.json,text/markdown,application/json" multiple hidden onChange={e => void read(e.currentTarget)}/>
      <input ref={folder} data-testid="folder-input" type="file" multiple hidden {...{ webkitdirectory: '' }} onChange={e => void read(e.currentTarget)}/>
      <button className="data-action primary" disabled={loading} onClick={() => files.current?.click()}><FileUp size={19}/><span>파일 선택<small>Markdown 여러 개 또는 Cosmos JSON 하나</small></span></button>
      <button className="data-action" disabled={loading} onClick={() => folder.current?.click()}><FolderOpen size={19}/><span>노드 폴더 선택<small>폴더 선택을 지원하는 브라우저에서 사용</small></span></button>
      <button className="data-action" disabled={loading} onClick={() => void onExport()}><Download size={19}/><span>{source === 'demo' ? '예제 묶음 내려받기' : '내 노트 묶음 내려받기'}<small>PC에서 내려받은 JSON을 휴대폰으로 옮겨 열 수 있습니다.</small></span></button>
      {source !== 'demo' && <button className="text-button demo-reset" onClick={() => { onDemo(); onClose(); }}><Orbit size={13}/>가상 예제로 돌아가기</button>}
      <p className="data-footnote">새로고침하면 불러온 파일은 메모리에서 사라집니다. 필요할 때 다시 선택하세요. 최대 2,000개 · 20MB.</p>
      {error && <p className="data-error" role="alert">{error}</p>}
    </div>
  </section></div>;
}
