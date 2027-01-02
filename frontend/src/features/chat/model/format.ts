import type { ChatMessageDTO } from '../api/dto';

import { formatClock, formatDateDivider, parseChatDate, sameDay } from '@/shared/lib/chatFormat';

export {
  formatClock,
  formatDateDivider,
  formatRoomTime,
  splitLinks,
} from '@/shared/lib/chatFormat';

const GROUP_GAP_MS = 3 * 60 * 1000;

export type ChatRow =
  | { kind: 'divider'; key: string; label: string }
  | { kind: 'system'; key: string; message: ChatMessageDTO }
  | {
      kind: 'message';
      key: string;
      message: ChatMessageDTO;
      isMine: boolean;
      /** 같은 사람의 연속 메시지 중 첫 번째 (아바타·이름 표시) */
      isFirst: boolean;
      /** 연속 메시지 중 마지막 (시간 표시) */
      isLast: boolean;
    };

/** 날짜 구분선 + 연속 메시지 묶음 계산 */
export function buildRows(messages: ChatMessageDTO[], myId: number | undefined): ChatRow[] {
  const rows: ChatRow[] = [];
  let prevDate: Date | null = null;

  messages.forEach((m, i) => {
    const date = parseChatDate(m.created_at);
    if (!prevDate || !sameDay(prevDate, date)) {
      rows.push({ kind: 'divider', key: `d-${m.id}`, label: formatDateDivider(m.created_at) });
    }
    prevDate = date;

    if (m.message_type === 'system') {
      rows.push({ kind: 'system', key: `s-${m.id}`, message: m });
      return;
    }

    const prev = messages[i - 1];
    const next = messages[i + 1];
    const continues = (a: ChatMessageDTO | undefined, b: ChatMessageDTO) =>
      !!a &&
      a.message_type !== 'system' &&
      a.sender?.id === b.sender?.id &&
      sameDay(parseChatDate(a.created_at), parseChatDate(b.created_at)) &&
      Math.abs(parseChatDate(b.created_at).getTime() - parseChatDate(a.created_at).getTime()) <
        GROUP_GAP_MS;

    rows.push({
      kind: 'message',
      key: m.client_id && m.id < 0 ? `c-${m.client_id}` : `m-${m.id}`,
      message: m,
      isMine: m.sender?.id === myId,
      isFirst: !continues(prev, m),
      isLast:
        !next || !continues(m, next) || formatClock(next.created_at) !== formatClock(m.created_at),
    });
  });
  return rows;
}

export const newClientId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
