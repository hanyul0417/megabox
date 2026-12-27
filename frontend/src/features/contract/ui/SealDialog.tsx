import { ImageUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { useSaveSealMutation } from '../api/queries';
import { createStamp, readImage, removeBackground, toPng } from '../model/image';

import Field from './Field';

import type { SealDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { Spinner } from '@/shared/components/ui/spinner';
import { Switch } from '@/shared/components/ui/switch';

const METHODS = [
  { key: 'photo', label: '사진 올리기' },
  { key: 'stamp', label: '이름으로 만들기' },
] as const;

/** 투명한 부분이 보이도록 격자 위에 보여준다 */
const CHECKERBOARD = {
  background: 'repeating-conic-gradient(#e8eaee 0 25%, #fff 0 50%) 0 0 / 16px 16px',
};

interface SealDialogProps {
  seal: SealDTO | null;
  onClose: () => void;
}

/** 회사 도장 등록. 도장을 찍은 종이 사진에서 배경을 지울 수 있다 */
const SealDialog = ({ seal, onClose }: SealDialogProps) => {
  const [method, setMethod] = useState<(typeof METHODS)[number]['key']>('photo');
  const [photo, setPhoto] = useState<ImageData | null>(null);
  const [isRemoving, setIsRemoving] = useState(true);
  const [strength, setStrength] = useState(40);
  const [name, setName] = useState('이준호');
  const saveMutation = useSaveSealMutation();

  const image = useMemo(() => {
    if (method === 'stamp') return createStamp(name);
    return photo && toPng(isRemoving ? removeBackground(photo, strength) : photo);
  }, [method, name, photo, isRemoving, strength]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPhoto(await readImage(file));
    } catch {
      toast.error('사진을 읽을 수 없습니다. JPG나 PNG 파일을 올려 주세요.');
    }
  };

  const preview = image ?? (method === 'photo' && !photo ? seal?.image : null);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>회사 도장</DialogTitle>
          <DialogDescription>
            새로 만드는 계약서의 사업주 서명란에 찍힙니다. 이미 보낸 계약서는 바뀌지 않습니다.
          </DialogDescription>
        </DialogHeader>

        <SegmentedTabs items={METHODS} value={method} onChange={setMethod} aria-label="등록 방법" />

        <div
          className="flex h-52 items-center justify-center rounded-xl border border-gray-200 p-4"
          style={CHECKERBOARD}
        >
          {preview ? (
            <img
              src={preview}
              alt="도장 미리보기"
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <p className="rounded-md bg-white px-3 py-1.5 text-sm text-gray-600">
              {photo && method === 'photo'
                ? '도장까지 모두 지워졌습니다. 강도를 낮춰 주세요.'
                : '등록된 도장이 없습니다.'}
            </p>
          )}
        </div>

        {method === 'photo' ? (
          <div className="space-y-4">
            <Button asChild variant="outline" className="w-full cursor-pointer">
              <label>
                <ImageUp className="size-4" />
                {photo ? '다른 사진 고르기' : '도장 사진 고르기'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => void handleFile(e)}
                />
              </label>
            </Button>
            {photo && (
              <>
                <div className="flex items-center justify-between">
                  <Label htmlFor="seal-remove">배경 지우기</Label>
                  <Switch id="seal-remove" checked={isRemoving} onCheckedChange={setIsRemoving} />
                </div>
                {isRemoving && (
                  <Field
                    id="seal-strength"
                    label="지우는 강도"
                    hint="배경이 남으면 올리고, 도장이 흐려지면 내려 주세요."
                  >
                    <input
                      id="seal-strength"
                      type="range"
                      min={5}
                      max={100}
                      value={strength}
                      className="w-full accent-mega"
                      onChange={(e) => setStrength(Number(e.target.value))}
                    />
                  </Field>
                )}
              </>
            )}
          </div>
        ) : (
          <Field id="seal-name" label="도장에 넣을 이름">
            <Input
              id="seal-name"
              maxLength={9}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            닫기
          </Button>
          <Button
            disabled={!image || saveMutation.isPending}
            onClick={() => image && saveMutation.mutate(image, { onSuccess: onClose })}
          >
            {saveMutation.isPending ? <Spinner className="size-4" /> : '이 도장으로 등록'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SealDialog;
