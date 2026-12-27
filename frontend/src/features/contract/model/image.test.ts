import { expect, it } from 'vitest';

import { layoutStamp } from './image';

it('도장 글자는 왼쪽에서 오른쪽으로 읽는다', () => {
  expect(layoutStamp('정한율')).toEqual([
    ['정', '한'],
    ['율', '인'],
  ]);
  expect(layoutStamp('남궁하늘')).toEqual([
    ['남', '궁'],
    ['하', '늘'],
  ]);
  expect(layoutStamp('김솔')).toEqual([['김'], ['솔']]);
  expect(layoutStamp(' ')).toEqual([]);
});
