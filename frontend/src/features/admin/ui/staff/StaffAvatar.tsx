import { Camera } from 'lucide-react';
import { useRef } from 'react';
import { toast } from 'sonner';

import {
  useDeleteAdminUserAvatarMutation,
  useUploadAdminUserAvatarMutation,
} from '../../api/queries';

import type { AdminUserDTO } from '../../api/dto';

import { Spinner } from '@/shared/components/ui/spinner';
import { getAvatarSrc } from '@/shared/lib/avatar';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
const MAX_SIZE = 5 * 1024 * 1024;

/** 프로필 사진. 누르면 사진을 골라 바로 바꾼다 */
const StaffAvatar = ({ user }: { user: AdminUserDTO }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadMutation = useUploadAdminUserAvatarMutation();
  const deleteMutation = useDeleteAdminUserAvatarMutation();
  const isPending = uploadMutation.isPending || deleteMutation.isPending;
  const src = getAvatarSrc(user.profile_image, user.gender);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ACCEPT.split(',').includes(file.type)) {
      toast.error('jpg, png, webp, gif 파일만 올릴 수 있습니다.');
      return;
    }
    if (file.size > MAX_SIZE) {
      toast.error('5MB 이하의 파일만 올릴 수 있습니다.');
      return;
    }
    uploadMutation.mutate({ memberId: user.id, file });
  };

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <button
        type="button"
        aria-label={`${user.name} 프로필 사진 변경`}
        disabled={isPending}
        onClick={() => fileInputRef.current?.click()}
        className="relative size-16 cursor-pointer rounded-full focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
      >
        {src ? (
          <img src={src} alt="" className="size-full rounded-full bg-mega-soft object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center rounded-full bg-mega-soft text-xl font-bold text-mega">
            {user.name.charAt(0)}
          </span>
        )}
        <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full bg-mega text-white ring-2 ring-white">
          {isPending ? <Spinner className="size-3.5" /> : <Camera className="size-3.5" />}
        </span>
      </button>
      {user.profile_image && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => deleteMutation.mutate(user.id)}
          className="mt-1 cursor-pointer text-xs text-gray-600 underline"
        >
          사진 삭제
        </button>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
};

export default StaffAvatar;
