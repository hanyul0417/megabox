import { Users } from 'lucide-react';

import { useBranchPhotoQuery } from '../api/queries';
import { useBlobUrl } from '../model/useBlobUrl';

import type { BranchPersonDTO } from '../api/dto';

import { getDefaultAvatarUrl } from '@/shared/lib/avatar';
import { cn } from '@/shared/lib/utils';

interface BranchAvatarProps {
  person: Pick<BranchPersonDTO, 'name' | 'gender' | 'photo'>;
  className?: string;
}

/** 프로필 사진. 없으면 커뮤니티와 같이 성별 기본 아이콘, 성별도 없으면 이름 첫 글자 */
export const BranchAvatar = ({ person, className }: BranchAvatarProps) => {
  const { data: blob } = useBranchPhotoQuery(person.photo);
  const src = useBlobUrl(blob) ?? getDefaultAvatarUrl(person.gender);

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-mega-secondary/10 text-mega-secondary',
        className,
      )}
    >
      {src ? (
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <span className="text-[0.8em] font-bold">{person.name.charAt(0)}</span>
      )}
    </span>
  );
};

/** 전체 채팅은 아이콘, 1:1 채팅은 상대 사진 */
export const BranchRoomAvatar = ({
  person,
  className,
}: {
  person: BranchPersonDTO | null;
  className: string;
}) =>
  person ? (
    <BranchAvatar person={person} className={className} />
  ) : (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl bg-mega/10 text-mega',
        className,
      )}
    >
      <Users aria-hidden className="size-[45%]" />
    </span>
  );
