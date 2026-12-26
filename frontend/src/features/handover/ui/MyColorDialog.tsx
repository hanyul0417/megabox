import { useState } from 'react';

import { useSetMyColorMutation } from '../api/queries';
import { getAdminHex, PRESET_COLORS, toAuthorColor } from '../model/authorColors';

import AuthorAvatar from './AuthorAvatar';

import type { HandoverAdminDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ColorPicker from '@/shared/components/ui/color-picker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Spinner } from '@/shared/components/ui/spinner';
import { cn } from '@/shared/lib/utils';

const QUICK_COLORS = [...PRESET_COLORS, '#000000', '#ffffff'];

interface MyColorDialogProps {
  admins: HandoverAdminDTO[];
  me: HandoverAdminDTO;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const MyColorDialog = ({ admins, me, onClose }: MyColorDialogProps) => {
  const [hex, setHex] = useState(() => getAdminHex(admins, me.id));
  const colorMutation = useSetMyColorMutation();
  const color = toAuthorColor(hex);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>내 색상</DialogTitle>
          <DialogDescription>
            인수인계와 달력에서 내 글이 이 색으로 모두에게 표시됩니다.
          </DialogDescription>
        </DialogHeader>

        {/* 미리보기 — 다른 관리자와 나란히 놓고 구분되는지 확인 */}
        <div className="space-y-3 rounded-xl border border-gray-200 p-3">
          <div className="flex items-center gap-2.5">
            <AuthorAvatar name={me.name} color={color} />
            <span className="text-sm font-semibold text-gray-900">{me.name}</span>
            <span
              style={color}
              className="ml-auto truncate rounded-md px-2 py-1 text-[11px] leading-tight font-medium"
            >
              달력에 이렇게 보여요
            </span>
          </div>
          <ul className="flex flex-wrap gap-x-3 gap-y-1.5 border-t border-gray-100 pt-3">
            {admins
              .filter((admin) => admin.id !== me.id)
              .map((admin) => (
                <li key={admin.id} className="flex items-center gap-1.5 text-xs text-gray-600">
                  <span
                    style={toAuthorColor(getAdminHex(admins, admin.id))}
                    className="size-3 rounded-full"
                  />
                  {admin.name}
                </li>
              ))}
          </ul>
        </div>

        <div className="grid grid-cols-6 gap-2 sm:grid-cols-12 sm:gap-1.5">
          {QUICK_COLORS.map((quick) => (
            <button
              key={quick}
              type="button"
              aria-label={`색상 ${quick}`}
              aria-pressed={quick === hex}
              onClick={() => setHex(quick)}
              style={toAuthorColor(quick)}
              className={cn(
                'mx-auto size-8 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:size-6',
                quick === hex && 'ring-2 ring-mega ring-offset-2',
              )}
            />
          ))}
        </div>

        <ColorPicker value={hex} onChange={setHex} />

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={colorMutation.isPending}>
            취소
          </Button>
          <Button
            onClick={() => colorMutation.mutate(hex, { onSuccess: onClose })}
            disabled={colorMutation.isPending}
          >
            {colorMutation.isPending ? <Spinner className="size-4" /> : '저장'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MyColorDialog;
