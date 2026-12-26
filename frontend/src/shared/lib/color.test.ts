import { describe, expect, it } from 'vitest';

import { getContrast, getReadableText, hexToHsv, hsvToHex, parseHex } from './color';

/** 000000 ~ ffffff 를 고르게 훑는 색 (17단계 × 3채널) */
const steps = Array.from({ length: 16 }, (_, i) => (i * 17).toString(16).padStart(2, '0'));
const colors = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));

describe('color', () => {
  it('hex 와 hsv 를 오가도 색이 변하지 않는다', () => {
    expect(colors.filter((hex) => hsvToHex(hexToHsv(hex)) !== hex)).toEqual([]);
    expect(hsvToHex(hexToHsv('#315f91'))).toBe('#315f91');
  });

  it('어떤 배경이든 글자가 읽힌다', () => {
    expect(colors.filter((hex) => getContrast(hex, getReadableText(hex)) < 4.5)).toEqual([]);
    expect(getReadableText('#000000')).toBe('#ffffff');
    expect(getReadableText('#ffffff')).toBe('#000000');
  });

  it('입력한 색상 코드를 정리한다', () => {
    expect(parseHex(' FFAA00 ')).toBe('#ffaa00');
    expect(parseHex('#000000')).toBe('#000000');
    expect(parseHex('#fff')).toBeNull();
    expect(parseHex('zzzzzz')).toBeNull();
  });
});
