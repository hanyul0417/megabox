import { splitMentions } from '../model/mention';

import type { HandoverAdminDTO } from '../api/dto';

interface MentionTextProps {
  text: string;
  admins: HandoverAdminDTO[];
}

/** 본문에서 태그한 관리자 이름을 강조한다 */
const MentionText = ({ text, admins }: MentionTextProps) =>
  splitMentions(
    text,
    admins.map((admin) => admin.name),
  ).map((segment, i) =>
    segment.isMention ? (
      <span key={i} className="font-semibold text-mega-secondary">
        {segment.text}
      </span>
    ) : (
      segment.text
    ),
  );

export default MentionText;
