import { describe, expect, it } from 'vitest';

import { htmlToRichText, parseRichText, richTextToHtml, stripRichText } from './richText';

function fromHtml(html: string): string {
  const el = document.createElement('div');
  el.innerHTML = html;
  return htmlToRichText(el);
}

describe('parseRichText', () => {
  it('서식이 없는 기존 글은 글자 그대로 둔다', () => {
    expect(parseRichText('안녕하세요\n둘째 줄')).toEqual([
      { type: 'text', text: '안녕하세요\n둘째 줄' },
    ]);
  });

  it('중첩 서식과 색을 해석한다', () => {
    expect(parseRichText('a[b]굵게 [color=#dc2626]빨강[/color][/b]')).toEqual([
      { type: 'text', text: 'a' },
      {
        type: 'format',
        format: 'b',
        children: [
          { type: 'text', text: '굵게 ' },
          { type: 'color', color: '#dc2626', children: [{ type: 'text', text: '빨강' }] },
        ],
      },
    ]);
  });

  it('팔레트에 없는 색과 짝이 맞지 않는 닫는 태그는 글자로 남긴다', () => {
    expect(stripRichText('[color=#123456]x[/color]')).toBe('[color=#123456]x[/color]');
    expect(stripRichText('x[/b]y')).toBe('x[/b]y');
  });

  it('닫히지 않은 태그는 끝까지 적용한다', () => {
    expect(stripRichText('[b]굵게')).toBe('굵게');
  });
});

describe('편집기 HTML ↔ 서식 텍스트', () => {
  it('브라우저 서식 태그를 변환한다', () => {
    expect(fromHtml('일반 <b>굵게</b> <u>밑줄</u> <font color="#2563eb">파랑</font>')).toBe(
      '일반 [b]굵게[/b] [u]밑줄[/u] [color=#2563eb]파랑[/color]',
    );
  });

  it('style 속성(rgb 색 포함)도 인식한다', () => {
    expect(fromHtml('<span style="font-weight: bold; color: rgb(220, 38, 38);">x</span>')).toBe(
      '[color=#dc2626][b]x[/b][/color]',
    );
  });

  it('줄(div)과 빈 줄을 줄바꿈으로 바꾼다', () => {
    expect(fromHtml('첫 줄<div><br></div><div>셋째 줄</div>')).toBe('첫 줄\n\n셋째 줄');
  });

  it('겹친 색을 바꿔도 태그 짝이 맞는다', () => {
    const out = fromHtml('<font color="#dc2626"><b>a<font color="#2563eb">b</font>c</b></font>');
    expect(out).toBe(
      '[color=#dc2626][b]a[/b][/color][color=#2563eb][b]b[/b][/color][color=#dc2626][b]c[/b][/color]',
    );
    expect(stripRichText(out)).toBe('abc');
  });

  it('같은 서식이 이어지면 합친다', () => {
    expect(fromHtml('<b>a</b><b><i>b</i></b>')).toBe('[b]a[i]b[/i][/b]');
  });

  it('팔레트 밖 색(기본색)과 지원하지 않는 태그는 버린다', () => {
    expect(fromHtml('<font color="#374151">x</font><a href="#">링크</a><img src="y">')).toBe(
      'x링크',
    );
  });

  it('HTML 로 바꿨다 되돌리면 원래 텍스트가 된다', () => {
    const src = '[b]굵게[/b]\n[color=#16a34a][u]초록 밑줄[/u][/color] <script>x</script>';
    const html = richTextToHtml(src);
    expect(html).not.toContain('<script>');
    expect(fromHtml(html)).toBe(src);
  });
});
