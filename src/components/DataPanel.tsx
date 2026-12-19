import { useRef } from 'react';
import { X, FileUp, FolderOpen, Download, Orbit } from 'lucide-react';
import { canOpenLocalFolder } from '../data/localFolder';
import type { DataSource } from '../hooks/useGraph';

const privateNotesPath = '/zzsnorlaxzz/Cosmos_Private/blob/main/graphs/README.md';
const privateNotesLogin = 'https://github.com/login?return_to=' + encodeURIComponent(privateNotesPath);
interface Props { source: DataSource; loading: boolean; error: string; onClose: () => void; onFiles: (files: File[]) => Promise<boolean>; onOpenFolder: () => Promise<boolean>; onExport: () => Promise<boolean>; onDemo: () => void; }
export default function DataPanel({ source, loading, error, onClose, onFiles, onOpenFolder, onExport, onDemo }: Props) {
  const files = useRef<HTMLInputElement>(null), folder = useRef<HTMLInputElement>(null);
  async function read(input: HTMLInputElement) { const chosen = [...input.files ?? []]; input.value = ''; if (chosen.length && await onFiles(chosen)) onClose(); }
  return <div className="modal-backdrop" onClick={onClose}><section className="data-modal" role="dialog" aria-modal="true" aria-label="내 노트 불러오기" onClick={e => e.stopPropagation()}>
    <div className="panel-title"><span><FolderOpen size={16}/>내 노트 불러오기</span><button className="icon-button" aria-label="노트 창 닫기" onClick={onClose}><X size={17}/></button></div>
    <div className="data-content"><h2>내 기기에서, 내 노트로.</h2><p>작업 폴더를 열거나 Markdown·Cosmos JSON을 가져오세요.<br/>노트는 기기 안에서 처리합니다.</p>
      <input ref={files} data-testid="notes-input" type="file" accept=".md,.json,text/markdown,application/json" multiple hidden onChange={e => void read(e.currentTarget)}/>
      <input ref={folder} data-testid="folder-input" type="file" multiple hidden {...{ webkitdirectory: '' }} onChange={e => void read(e.currentTarget)}/>
      {canOpenLocalFolder() ? <button className="data-action primary" disabled={loading} onClick={async () => {
        if (await onOpenFolder()) onClose();
      }}><FolderOpen size={19}/><span>작업 폴더 열기<small>별도 작업 폴더를 선택해 Markdown을 만들고 편집합니다.</small></span></button> : <p className="data-footnote">작업 폴더 편집은 데스크톱 Chrome 또는 Edge를 사용하세요.</p>}
      <button className="data-action" disabled={loading} onClick={() => files.current?.click()}><FileUp size={19}/><span>파일 선택<small>Markdown 여러 개 또는 Cosmos JSON 하나</small></span></button>
      <button className="data-action" disabled={loading} onClick={() => folder.current?.click()}><FolderOpen size={19}/><span>노드 폴더 선택<small>파일을 가져와 수정본 내려받기</small></span></button>
      <button className="data-action" disabled={loading} onClick={() => void onExport()}><Download size={19}/><span>{source === 'demo' ? '예제 묶음 내려받기' : '내 노트 묶음 내려받기'}<small>PC에서 내려받은 JSON을 휴대폰으로 옮겨 열 수 있습니다.</small></span></button>
      {source !== 'demo' && <button className="text-button demo-reset" onClick={() => { onDemo(); onClose(); }}><Orbit size={13}/>가상 예제로 돌아가기</button>}
      <a className="data-action" href={privateNotesLogin} target="_blank" rel="noreferrer"><Orbit size={19}/><span>GitHub에서 내 노트 보기<small>zzsnorlaxzz 계정으로 로그인하면 비공개 노트가 열립니다.</small></span></a>
      <p className="data-footnote">저장한 Markdown은 작업 폴더에 남습니다. 새로고침 후에는 폴더나 파일을 다시 선택하세요. 최대 2,000개 · 20MB.</p>
      {error && <p className="data-error" role="alert">{error}</p>}
    </div>
  </section></div>;
}
