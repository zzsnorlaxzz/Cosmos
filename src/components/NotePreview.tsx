import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import type { GraphNode } from '../types';
export default function NotePreview({ node, onLink }: { node: GraphNode; onLink: (target: string) => void }) {
  return <MarkdownContent markdown={node.body} onLink={onLink}/>;
}

export function MarkdownContent({ markdown, onLink }: { markdown: string; onLink?: (target: string) => void }) {
  // Wiki links become local UI actions. Never interpret note-provided HTML or load remote images.
  const body = markdown.replace(/\[\[([^\]]+)\]\]/g, (_, content: string) => {
    const [target, alias] = content.split('|'); return `[${alias ?? target.split('#')[0]}](#note=${encodeURIComponent(target.split('#')[0])})`;
  });
  return <div className="markdown"><ReactMarkdown skipHtml remarkPlugins={[remarkMath]} rehypePlugins={[[rehypeKatex, { strict: false }]]} components={{
    img: ({ alt }) => <span className="muted">[이미지: {alt ?? '첨부'}]</span>,
    a: ({ href, children }) => !onLink ? <span className="editor-preview-link">{children}</span> : href?.startsWith('#note=') ? <button className="wiki-link" onClick={() => onLink(decodeURIComponent(href.slice(6)))}>{children}</button> : href?.endsWith('.md') ? <button className="wiki-link" onClick={() => onLink(href)}>{children}</button> : <a href={href} target="_blank" rel="noreferrer">{children}</a>,
  }}>{body}</ReactMarkdown></div>;
}
