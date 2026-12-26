import type { AuthorColor } from '../model/authorColors';

import { cn } from '@/shared/lib/utils';

interface AuthorAvatarProps {
  name: string;
  color: AuthorColor;
  className?: string;
}

/** 작성자 색 바탕에 이름 첫 글자 (이름은 항상 옆에 함께 표시한다) */
const AuthorAvatar = ({ name, color, className }: AuthorAvatarProps) => (
  <span
    aria-hidden
    style={{ backgroundColor: color.solid }}
    className={cn(
      'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white select-none',
      className,
    )}
  >
    {name.slice(0, 1)}
  </span>
);

export default AuthorAvatar;
