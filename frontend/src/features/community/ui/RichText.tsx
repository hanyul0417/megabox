import { Fragment, useMemo, type ReactNode } from 'react';

import { parseRichText, type RichNode } from '../model/richText';

const FORMAT_CLASS = {
  b: 'font-bold',
  i: 'italic',
  u: 'underline underline-offset-2',
  s: 'line-through',
} as const;

function renderNodes(nodes: RichNode[]): ReactNode[] {
  return nodes.map((node, i) => {
    if (node.type === 'text') return <Fragment key={i}>{node.text}</Fragment>;
    if (node.type === 'color') {
      return (
        <span key={i} style={{ color: node.color }}>
          {renderNodes(node.children)}
        </span>
      );
    }
    return (
      <span key={i} className={FORMAT_CLASS[node.format]}>
        {renderNodes(node.children)}
      </span>
    );
  });
}

/** 서식([b] [i] [u] [s] [color]) 이 들어간 본문 텍스트를 렌더링한다 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const nodes = useMemo(() => parseRichText(text), [text]);
  return <span className={className ?? 'whitespace-pre-wrap'}>{renderNodes(nodes)}</span>;
}
