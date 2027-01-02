import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  useDeleteShiftPresetMutation,
  useShiftPresetsQuery,
  useUpdateShiftPresetMutation,
} from '../../api/queries';
import StandardCard from '../StandardCard';

import PresetDialog from './PresetDialog';
import PresetPreview from './PresetPreview';

import type { ShiftPresetDTO } from '../../api/dto';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import QueryState from '@/shared/components/ui/QueryState';

const MAX_PRESETS = 8;

type OpenDialog = { type: 'add' } | { type: 'edit' | 'delete'; preset: ShiftPresetDTO };

const ShiftPresetCard = () => {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const closeDialog = () => setDialog(null);
  const query = useShiftPresetsQuery();
  const updateMutation = useUpdateShiftPresetMutation();
  const deleteMutation = useDeleteShiftPresetMutation();
  const onError = (error: unknown) => {
    toast.error(getErrorMessage(error));
  };

  const presets = query.data ?? [];
  const nextSortOrder = Math.max(-1, ...presets.map(({ sort_order }) => sort_order)) + 1;

  /** 옆 프리셋과 순서를 맞바꾼다 */
  const swap = async (preset: ShiftPresetDTO, other: ShiftPresetDTO) => {
    try {
      await updateMutation.mutateAsync({ id: preset.id, data: { sort_order: other.sort_order } });
      await updateMutation.mutateAsync({ id: other.id, data: { sort_order: preset.sort_order } });
    } catch (error) {
      onError(error);
    }
  };

  return (
    <StandardCard
      title="시프트 프리셋"
      actions={
        <Button
          size="sm"
          disabled={presets.length >= MAX_PRESETS}
          onClick={() => setDialog({ type: 'add' })}
        >
          <Plus className="size-4" />
          추가
        </Button>
      }
    >
      <p className="mb-3 text-sm text-gray-600">
        스케줄을 작성할 때 누르는 시간 버튼입니다. {presets.length}/{MAX_PRESETS}개
      </p>
      <QueryState query={query}>
        {presets.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-600">등록한 프리셋이 없습니다.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {presets.map((preset, index) => (
              <li key={preset.id} className="flex items-center gap-2 py-2">
                <div className="flex">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`${preset.label} 위로`}
                    disabled={index === 0 || updateMutation.isPending}
                    onClick={() => void swap(preset, presets[index - 1])}
                  >
                    <ChevronUp className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`${preset.label} 아래로`}
                    disabled={index === presets.length - 1 || updateMutation.isPending}
                    onClick={() => void swap(preset, presets[index + 1])}
                  >
                    <ChevronDown className="size-4" />
                  </Button>
                </div>
                <PresetPreview {...preset} />
                <div className="ml-auto flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`${preset.label} 수정`}
                    onClick={() => setDialog({ type: 'edit', preset })}
                  >
                    수정
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-danger"
                    aria-label={`${preset.label} 삭제`}
                    onClick={() => setDialog({ type: 'delete', preset })}
                  >
                    삭제
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryState>

      {(dialog?.type === 'add' || dialog?.type === 'edit') && (
        <PresetDialog
          preset={dialog.type === 'edit' ? dialog.preset : undefined}
          nextSortOrder={nextSortOrder}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title={`${dialog.preset.label} 프리셋을 삭제하시겠습니까?`}
          description="이미 작성한 스케줄은 바뀌지 않습니다."
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() =>
            deleteMutation.mutate(dialog.preset.id, { onSuccess: closeDialog, onError })
          }
          onCancel={closeDialog}
        />
      )}
    </StandardCard>
  );
};

export default ShiftPresetCard;
