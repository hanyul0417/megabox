export interface TextSegment {
  text: string;
  isMention: boolean;
}

/** 이메일 주소의 @ 는 태그가 아니다 */
const EMAIL_CHAR = /[A-Za-z0-9._%+-]/;

const isMentionStart = (text: string, at: number) => at === 0 || !EMAIL_CHAR.test(text[at - 1]);

/** 본문을 '@이름' 과 나머지로 나눈다. 알림을 보내는 백엔드(_mentioned_ids)와 기준이 같아야 한다 */
export const splitMentions = (text: string, names: string[]): TextSegment[] => {
  // 이름이 겹치면 긴 이름을 먼저 찾는다
  const sorted = names.filter(Boolean).sort((a, b) => b.length - a.length);
  const segments: TextSegment[] = [];
  let start = 0;
  let at = text.indexOf('@');
  while (at >= 0) {
    const name = isMentionStart(text, at)
      ? sorted.find((candidate) => text.startsWith(candidate, at + 1))
      : undefined;
    const end = at + 1 + (name?.length ?? 0);
    if (name) {
      if (at > start) segments.push({ text: text.slice(start, at), isMention: false });
      segments.push({ text: text.slice(at, end), isMention: true });
      start = end;
    }
    at = text.indexOf('@', end);
  }
  if (start < text.length) segments.push({ text: text.slice(start), isMention: false });
  return segments;
};

export interface MentionQuery {
  /** '@' 위치 */
  start: number;
  keyword: string;
}

/** 커서 바로 앞에서 입력 중인 태그. 없으면 null */
export const findMentionQuery = (text: string, cursor: number): MentionQuery | null => {
  const match = /@([\wㄱ-ㅎㅏ-ㅣ가-힣]*)$/.exec(text.slice(0, cursor));
  if (!match || !isMentionStart(text, match.index)) return null;
  // 아직 완성되지 않은 글자(ㄱ, ㅏ)는 빼고 찾는다
  return { start: match.index, keyword: match[1].replace(/[ㄱ-ㅎㅏ-ㅣ]+$/, '') };
};
