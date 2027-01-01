import type { HandoverAdminDTO, HandoverNoteDTO } from '../api/dto';

/** 글을 확인해야 하는 관리자. 글쓴이는 뺀다 */
export const getConfirmers = (
  note: Pick<HandoverNoteDTO, 'author_id' | 'confirm_all' | 'confirm_user_ids'>,
  admins: HandoverAdminDTO[],
): HandoverAdminDTO[] =>
  admins.filter(
    ({ id }) => id !== note.author_id && (note.confirm_all || note.confirm_user_ids.includes(id)),
  );
