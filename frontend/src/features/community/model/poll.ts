import type { CreatePollDTO } from '../api/dto';

export const MAX_POLL_OPTIONS = 10;

export interface PollDraft {
  options: string[];
  multiple: boolean;
  anonymous: boolean;
  /** YYYY-MM-DD, 빈 문자열이면 마감 없음 */
  closesOn: string;
}

export const EMPTY_POLL: PollDraft = {
  options: ['', ''],
  multiple: false,
  anonymous: false,
  closesOn: '',
};

/** 입력한 투표를 확인해 요청 형식으로 바꾼다. 문제가 있으면 안내 문구를 돌려준다. */
export function toCreatePoll(draft: PollDraft): CreatePollDTO | string {
  const options = draft.options.map((o) => o.trim()).filter(Boolean);
  if (options.length < 2) return '투표 항목을 2개 이상 입력해주세요.';
  if (new Set(options).size !== options.length) return '같은 투표 항목이 있습니다.';
  return {
    options,
    multiple: draft.multiple,
    anonymous: draft.anonymous,
    closes_on: draft.closesOn || null,
  };
}

/** 항목을 눌렀을 때의 새 선택. 이미 고른 항목을 누르면 취소된다. */
export function toggleOption(selected: number[], id: number, multiple: boolean): number[] {
  if (selected.includes(id)) return selected.filter((s) => s !== id);
  return multiple ? [...selected, id] : [id];
}
