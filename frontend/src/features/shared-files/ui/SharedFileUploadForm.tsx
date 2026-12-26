import { FileText, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { useUploadSharedFileMutation } from '../api/queries';

import { Button } from '@/shared/components/ui/button';
import { Label } from '@/shared/components/ui/label';
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';
import { formatFileSize } from '@/shared/lib/file';
import { cn } from '@/shared/lib/utils';

const MAX_FILE_MB = 15;
const MAX_DESCRIPTION = 500;

const SharedFileUploadForm = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const uploadMutation = useUploadSharedFileMutation();
  const isPending = uploadMutation.isPending;

  const selectFile = (next?: File) => {
    if (!next || isPending) return;
    if (next.size === 0) {
      toast.error('빈 파일은 업로드할 수 없습니다.');
      return;
    }
    if (next.size > MAX_FILE_MB * 1024 * 1024) {
      toast.error(`${MAX_FILE_MB}MB 이하 파일만 가능합니다.`);
      return;
    }
    setFile(next);
  };

  const handleSubmit = () => {
    if (!file) return;
    uploadMutation.mutate(
      { file, description: description.trim() },
      {
        onSuccess: () => {
          setFile(null);
          setDescription('');
        },
      },
    );
  };

  return (
    <div className="max-w-xl space-y-5">
      {/* 파일 */}
      <div className="space-y-1.5">
        <Label>
          파일 <span className="text-destructive">*</span>
        </Label>
        <input
          ref={inputRef}
          type="file"
          hidden
          onChange={(e) => {
            selectFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {file ? (
          <div className="flex items-center gap-3 rounded-xl border border-mega bg-mega/5 px-4 py-3">
            <FileText className="size-5 shrink-0 text-mega" />
            <div className="min-w-0 flex-1">
              <p className="break-anywhere text-sm font-semibold text-mega">{file.name}</p>
              <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setFile(null)}
              disabled={isPending}
              aria-label="선택한 파일 취소"
            >
              <X className="size-4" />
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              selectFile(e.dataTransfer.files[0]);
            }}
            className={cn(
              'flex w-full flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-7 text-center transition-colors',
              'focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
              isDragging ? 'border-mega bg-mega/5' : 'border-gray-300 hover:bg-gray-50',
            )}
          >
            <Upload className="mb-1 size-5 text-mega-secondary" />
            <span className="text-sm font-semibold">파일을 선택하거나 끌어다 놓으세요</span>
            <span className="text-xs text-muted-foreground">최대 {MAX_FILE_MB}MB</span>
          </button>
        )}
      </div>

      {/* 설명 */}
      <div className="space-y-1.5">
        <Label htmlFor="shared-file-description">설명</Label>
        <Textarea
          id="shared-file-description"
          placeholder="파일에 대한 설명을 입력하세요"
          rows={3}
          maxLength={MAX_DESCRIPTION}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={isPending}
        />
        <p className="text-right text-xs text-muted-foreground">
          {description.length} / {MAX_DESCRIPTION}
        </p>
      </div>

      <Button onClick={handleSubmit} disabled={!file || isPending} className="w-full">
        {isPending ? <Spinner className="size-4" /> : <Upload className="size-4" />}
        {isPending ? '업로드 중...' : '업로드'}
      </Button>
    </div>
  );
};

export default SharedFileUploadForm;
