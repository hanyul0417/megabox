import { FileSpreadsheet, Printer, Upload } from 'lucide-react';
import { useRef, useState, type PropsWithChildren } from 'react';

import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';
import { cn } from '@/shared/lib/utils';

interface ShowFileFrameProps extends PropsWithChildren {
  /** 읽은 파일 이름. 없으면 업로드 화면만 보여준다 */
  fileName: string | undefined;
  isPending: boolean;
  /** 출력할 수 있는 상태. 생략하면 출력 버튼을 두지 않는다 (내용 안에 따로 있을 때) */
  isReady?: boolean;
  /** 업로드 칸을 낮게 */
  compact?: boolean;
  onSelect: (file: File) => void;
}

/** 상영시간표 엑셀을 올려 만드는 출력물의 공통 틀 (업로드, 다른 파일, 출력) */
const ShowFileFrame = ({
  fileName,
  isPending,
  isReady,
  compact,
  onSelect,
  children,
}: ShowFileFrameProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const selectFile = (file?: File) => {
    if (file && !isPending) onSelect(file);
  };

  return (
    <div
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
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx"
        hidden
        onChange={(e) => {
          selectFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {fileName === undefined ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex w-full flex-col items-center gap-1 rounded-xl border border-dashed px-4 text-center transition-colors',
            'focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
            compact ? 'py-10' : 'py-20',
            isDragging ? 'border-mega bg-mega/5' : 'border-gray-300 hover:bg-gray-50',
          )}
        >
          {isPending ? (
            <Spinner />
          ) : (
            <>
              <Upload className="mb-1 size-5 text-mega-secondary" />
              <span className="text-sm font-semibold">
                상영시간표 엑셀을 선택하거나 끌어다 놓으세요
              </span>
              <span className="text-xs text-muted-foreground">xlsx 파일</span>
            </>
          )}
        </button>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto flex min-w-0 items-center gap-2 text-sm font-semibold text-gray-900">
              <FileSpreadsheet className="size-5 shrink-0 text-mega-secondary" />
              <span className="break-anywhere">{fileName}</span>
            </p>
            <Button variant="outline" onClick={() => inputRef.current?.click()}>
              <Upload className="size-4" />
              다른 파일
            </Button>
            {isReady !== undefined && (
              <Button disabled={!isReady} onClick={() => window.print()}>
                <Printer className="size-4" />
                출력
              </Button>
            )}
          </div>

          {children}
        </div>
      )}
    </div>
  );
};

export default ShowFileFrame;
