import type { BranchMessageDTO } from '../api/dto';

/** 같은 사람이 이 시간 안에 이어서 보내면 한 묶음으로 본다 */
const GROUP_GAP = 3 * 60 * 1000;

const isSameGroup = (a: BranchMessageDTO | undefined, b: BranchMessageDTO) =>
  a?.branch === b.branch &&
  a.sender_name === b.sender_name &&
  a.is_mine === b.is_mine &&
  a.created_at.slice(0, 10) === b.created_at.slice(0, 10) &&
  new Date(b.created_at).getTime() - new Date(a.created_at).getTime() < GROUP_GAP;

/** 메시지마다 날짜 구분선과 보낸 사람 이름을 보여줄지 정한다 */
export const toChatRows = (messages: BranchMessageDTO[]) =>
  messages.map((message, index) => {
    const prev = messages[index - 1] as BranchMessageDTO | undefined;
    return {
      message,
      isNewDay: prev?.created_at.slice(0, 10) !== message.created_at.slice(0, 10),
      /** 묶음의 첫 메시지 (이름과 프로필 표시) */
      isFirst: !isSameGroup(prev, message),
    };
  });
