import type { HandoverAdminDTO, HandoverNoteDTO } from '../api/dto';

/** 글을 확인해야 하는 관리자. 전체일 때는 글쓴이를 빼고, 직접 지정하면 글쓴이도 포함한다 */
export const getConfirmers = (
  note: Pick<HandoverNoteDTO, 'author_id' | 'confirm_all' | 'confirm_user_ids'>,
  admins: HandoverAdminDTO[],
): HandoverAdminDTO[] =>
  admins.filter(({ id }) =>
    note.confirm_all ? id !== note.author_id : note.confirm_user_ids.includes(id),
  );
