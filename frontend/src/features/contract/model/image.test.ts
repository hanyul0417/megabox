import { expect, it } from 'vitest';

import { layoutStamp } from './image';

it('도장 글자는 오른쪽 위에서 아래로 읽는다', () => {
  expect(layoutStamp('이준호')).toEqual([
    ['호', '인'],
    ['이', '준'],
  ]);
  expect(layoutStamp('남궁하늘')).toEqual([
    ['하', '늘'],
    ['남', '궁'],
  ]);
  expect(layoutStamp('김솔')).toEqual([['김', '솔']]);
  expect(layoutStamp(' ')).toEqual([[]]);
});
