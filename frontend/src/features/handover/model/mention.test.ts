import { describe, expect, it } from 'vitest';

import { getConfirmers } from './confirm';
import { findMentionQuery, splitMentions } from './mention';

const NAMES = ['이둘', '이둘리', '박셋'];
const mentions = (text: string) =>
  splitMentions(text, NAMES)
    .filter((segment) => segment.isMention)
    .map((segment) => segment.text);

describe('splitMentions', () => {
  it('뒤에 글자가 붙어도 찾고, 긴 이름을 먼저 찾는다', () => {
    expect(mentions('@이둘리님 @이둘 확인 @박셋@이둘')).toEqual([
      '@이둘리',
      '@이둘',
      '@박셋',
      '@이둘',
    ]);
  });

  it('관리자가 아닌 이름과 이메일 주소는 태그가 아니다', () => {
    expect(mentions('@크루 mail@박셋 @@박셋')).toEqual(['@박셋']);
  });

  it('나눈 글자를 이으면 원래 본문과 같다', () => {
    const text = '앞 @이둘 가운데\n@없음 @박셋님 끝';
    expect(
      splitMentions(text, NAMES)
        .map((segment) => segment.text)
        .join(''),
    ).toBe(text);
  });
});

it('커서 앞에서 입력 중인 태그를 찾는다', () => {
  expect(findMentionQuery('안녕 @이', 5)).toEqual({ start: 3, keyword: '이' });
  expect(findMentionQuery('@이ㄷ', 3)).toEqual({ start: 0, keyword: '이' });
  expect(findMentionQuery('@', 1)).toEqual({ start: 0, keyword: '' });
  expect(findMentionQuery('@이둘 ', 4)).toBeNull();
  expect(findMentionQuery('a@b', 3)).toBeNull();
});

it('글쓴이는 직접 지정했을 때만 확인 대상이다', () => {
  const admins = [1, 2, 3].map((id) => ({ id, name: `${id}`, color: null }));
  const ids = (confirm_all: boolean, confirm_user_ids: number[]) =>
    getConfirmers({ author_id: 1, confirm_all, confirm_user_ids }, admins).map(({ id }) => id);
  expect(ids(true, [])).toEqual([2, 3]);
  expect(ids(false, [3, 9])).toEqual([3]);
  expect(ids(false, [1, 3])).toEqual([1, 3]);
});
