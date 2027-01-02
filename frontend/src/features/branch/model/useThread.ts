import { useEffect, useRef, useState } from 'react';

import { useBranchMessagesQuery, useMarkReadMutation } from '../api/queries';

/** 전체 채팅. 의뢰의 댓글은 의뢰 id, 1:1 채팅은 음수를 쓴다 */
export const LOBBY = 0;
const PAGE = 50;
const MAX = 1000;

/** 최근 메시지를 주기적으로 읽고, 화면에 보이면 읽음으로 표시한다 */
export const useThread = (threadId: number) => {
  const [limit, setLimit] = useState(PAGE);
  const query = useBranchMessagesQuery(threadId, limit);
  const { mutate: markRead } = useMarkReadMutation(threadId);
  const markedId = useRef(0);

  const messages = query.data?.messages ?? [];
  const lastId = messages.at(-1)?.id ?? 0;

  useEffect(() => {
    const mark = () => {
      if (document.visibilityState !== 'visible' || lastId <= markedId.current) return;
      markedId.current = lastId;
      markRead(lastId);
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, [lastId, markRead]);

  return {
    query,
    messages,
    lastId,
    /** 이전 메시지가 없으면 undefined */
    loadOlder:
      query.data?.has_more && limit < MAX
        ? () => setLimit((prev) => Math.min(prev * 2, MAX))
        : undefined,
  };
};
