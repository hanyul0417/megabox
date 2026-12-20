/**
 * 게시글 본문 서식 (굵게/기울임/밑줄/취소선/글자색)
 *
 * 저장 형식은 HTML 이 아닌 BBCode 형태의 평문이다.
 *   [b]굵게[/b] [i]기울임[/i] [u]밑줄[/u] [s]취소선[/s] [color=#dc2626]빨강[/color]
 * - 기존 평문 게시글과 그대로 호환된다.
 * - 렌더링은 React 요소로만 하므로 HTML 주입 위험이 없다.
 * - 글자색은 아래 팔레트에 있는 값만 인정한다.
 */

export type RichFormat = 'b' | 'i' | 'u' | 's';

export const TEXT_COLORS = [
  { label: '빨강', value: '#dc2626' },
  { label: '주황', value: '#ea580c' },
  { label: '노랑', value: '#ca8a04' },
  { label: '초록', value: '#16a34a' },
  { label: '파랑', value: '#2563eb' },
  { label: '보라', value: '#7c3aed' },
  { label: '회색', value: '#9ca3af' },
] as const;

const COLOR_SET = new Set<string>(TEXT_COLORS.map((c) => c.value));

export function isAllowedColor(color: string): boolean {
  return COLOR_SET.has(color.toLowerCase());
}

export type RichNode =
  | { type: 'text'; text: string }
  | { type: 'format'; format: RichFormat; children: RichNode[] }
  | { type: 'color'; color: string; children: RichNode[] };

type Frame = {
  node: Extract<RichNode, { children: RichNode[] }> | null;
  children: RichNode[];
  tag: string;
};

const TAG_RE = /\[(\/?)(b|i|u|s|color)(?:=(#[0-9a-fA-F]{6}))?\]/g;

/** BBCode 문자열 → 트리. 짝이 맞지 않는 닫는 태그나 허용되지 않은 색은 글자 그대로 둔다. */
export function parseRichText(input: string): RichNode[] {
  const root: Frame = { node: null, children: [], tag: '' };
  const stack: Frame[] = [root];
  const pushText = (text: string) => {
    if (!text) return;
    const list = stack[stack.length - 1].children;
    const last = list[list.length - 1];
    if (last && last.type === 'text') last.text += text;
    else list.push({ type: 'text', text });
  };

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  TAG_RE.lastIndex = 0;
  while ((match = TAG_RE.exec(input)) !== null) {
    pushText(input.slice(lastIndex, match.index));
    lastIndex = match.index + match[0].length;
    const [raw, closing, tag, color] = match;

    if (closing) {
      if (color || stack.length === 1 || stack[stack.length - 1].tag !== tag) {
        pushText(raw);
        continue;
      }
      const frame = stack.pop()!;
      frame.node!.children = frame.children;
      if (frame.children.length > 0) stack[stack.length - 1].children.push(frame.node!);
      continue;
    }

    let node: Frame['node'];
    if (tag === 'color') {
      if (!color || !isAllowedColor(color)) {
        pushText(raw);
        continue;
      }
      node = { type: 'color', color: color.toLowerCase(), children: [] };
    } else {
      if (color) {
        pushText(raw);
        continue;
      }
      node = { type: 'format', format: tag as RichFormat, children: [] };
    }
    stack.push({ node, children: [], tag });
  }
  pushText(input.slice(lastIndex));

  // 닫히지 않은 태그는 끝까지 적용된 것으로 본다
  while (stack.length > 1) {
    const frame = stack.pop()!;
    frame.node!.children = frame.children;
    if (frame.children.length > 0) stack[stack.length - 1].children.push(frame.node!);
  }
  return root.children;
}

/** 서식 태그 제거 (목록 미리보기·글자 수용) */
export function stripRichText(input: string): string {
  const out: string[] = [];
  const walk = (nodes: RichNode[]) => {
    for (const n of nodes) {
      if (n.type === 'text') out.push(n.text);
      else walk(n.children);
    }
  };
  walk(parseRichText(input));
  return out.join('');
}

// ─────────────────────────────────────────────
// 편집기(contentEditable) ↔ BBCode 변환
// ─────────────────────────────────────────────
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const FORMAT_HTML_TAG: Record<RichFormat, string> = { b: 'b', i: 'i', u: 'u', s: 's' };

/** BBCode → 편집기에 넣을 HTML (텍스트는 모두 이스케이프) */
export function richTextToHtml(input: string): string {
  const render = (nodes: RichNode[]): string =>
    nodes
      .map((n) => {
        if (n.type === 'text') return escapeHtml(n.text).replace(/\n/g, '<br>');
        if (n.type === 'color') return `<font color="${n.color}">${render(n.children)}</font>`;
        const tag = FORMAT_HTML_TAG[n.format];
        return `<${tag}>${render(n.children)}</${tag}>`;
      })
      .join('');
  return render(parseRichText(input));
}

const BLOCK_TAGS = new Set([
  'DIV',
  'P',
  'LI',
  'UL',
  'OL',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'BLOCKQUOTE',
  'PRE',
]);

function normalizeColor(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(value)) return value;
  if (/^#[0-9a-f]{3}$/.test(value)) {
    return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  const rgb = value.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgb) {
    return `#${rgb
      .slice(1, 4)
      .map((v) => Number(v).toString(16).padStart(2, '0'))
      .join('')}`;
  }
  return null;
}

interface StyleState {
  formats: ReadonlySet<RichFormat>;
  color: string | null;
}

interface Run extends StyleState {
  text: string;
}

const FORMAT_ORDER: RichFormat[] = ['b', 'i', 'u', 's'];

/** 한 요소가 적용하는 서식을 부모 상태에 더한다 */
function applyElementStyle(el: HTMLElement, parent: StyleState): StyleState {
  const formats = new Set(parent.formats);
  const tag = el.tagName;
  const style = el.style;
  if (tag === 'B' || tag === 'STRONG') formats.add('b');
  if (tag === 'I' || tag === 'EM') formats.add('i');
  if (tag === 'U' || tag === 'INS') formats.add('u');
  if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') formats.add('s');
  const weight = style.fontWeight;
  if (weight === 'bold' || weight === 'bolder' || Number(weight) >= 600) formats.add('b');
  if (weight === 'normal' || (weight && Number(weight) > 0 && Number(weight) < 600))
    formats.delete('b');
  if (style.fontStyle === 'italic') formats.add('i');
  if (style.fontStyle === 'normal') formats.delete('i');
  const deco = `${style.textDecoration} ${style.textDecorationLine}`;
  if (deco.includes('underline')) formats.add('u');
  if (deco.includes('line-through')) formats.add('s');

  let color = parent.color;
  const raw =
    normalizeColor(tag === 'FONT' ? el.getAttribute('color') : null) ?? normalizeColor(style.color);
  // 팔레트 밖 색(기본색 포함)은 색 없음으로 본다
  if (raw) color = isAllowedColor(raw) ? raw : null;
  return { formats, color };
}

/** DOM → (글자, 서식) 구간 목록. 줄바꿈은 서식 없는 '\n' 구간이 된다. */
function collectRuns(root: HTMLElement): Run[] {
  const runs: Run[] = [];
  let needBreak = false;
  const plain: StyleState = { formats: new Set(), color: null };
  const pushBreak = () => runs.push({ text: '\n', ...plain });
  const atLineStart = () => runs.length === 0 || runs[runs.length - 1].text.endsWith('\n');

  const walk = (node: Node, state: StyleState) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').replace(/\u00a0/g, ' ').replace(/\u200b/g, '');
      if (!text) return;
      if (needBreak && !atLineStart()) pushBreak();
      needBreak = false;
      text.split('\n').forEach((part, idx) => {
        if (idx > 0) pushBreak();
        if (part) runs.push({ text: part, ...state });
      });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName;
    if (tag === 'IMG' || tag === 'SCRIPT' || tag === 'STYLE') return;
    if (tag === 'BR') {
      if (needBreak && !atLineStart()) pushBreak();
      needBreak = false;
      pushBreak();
      return;
    }
    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock) {
      if (!atLineStart()) pushBreak();
      needBreak = false;
    }
    const next = applyElementStyle(el, state);
    el.childNodes.forEach((child) => walk(child, next));
    if (isBlock) needBreak = true;
  };

  root.childNodes.forEach((child) => walk(child, plain));
  return runs;
}

/** 편집기 DOM → BBCode. 지원하지 않는 태그·스타일은 버리고 글자만 남긴다. */
export function htmlToRichText(root: HTMLElement): string {
  // 구간마다 [color][b][i][u][s]글자[/s][/u][/i][/b][/color] 순서로 감싼 뒤
  // 이웃 구간 사이의 "닫고 바로 같은 태그 열기"를 지워 합친다 → 항상 짝이 맞는다
  const wrapped = collectRuns(root)
    .map((run) => {
      if (run.text === '\n') return '\n';
      let open = '';
      let close = '';
      if (run.color) {
        open += `[color=${run.color}]`;
        close = '[/color]';
      }
      for (const f of FORMAT_ORDER) {
        if (run.formats.has(f)) {
          open += `[${f}]`;
          close = `[/${f}]` + close;
        }
      }
      return open + run.text + close;
    })
    .join('');

  return wrapped
    .replace(/\[\/(b|i|u|s)\]\[\1\]/g, '')
    .replace(
      /\[\/color\]\[color=(#[0-9a-f]{6})\]/g,
      (m: string, c: string, offset: number, s: string) => {
        // 방금 닫은 색과 같은 색을 다시 열 때만 합친다
        const prev = s.lastIndexOf('[color=', offset);
        return prev >= 0 && s.slice(prev + 7, prev + 14) === c ? '' : m;
      },
    );
}
