import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useBranchImageQuery, useDownloadBranchFileMutation } from '../api/queries';

import type { BranchFileDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { formatFileSize } from '@/shared/lib/file';

/** 사진은 누르면 크게 보이고, 나머지 파일은 내려받는다 */
const FileView = ({ file }: { file: BranchFileDTO }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [url, setUrl] = useState<string>();
  const { data: blob } = useBranchImageQuery(file);
  const downloadMutation = useDownloadBranchFileMutation();
  const download = () => downloadMutation.mutate(file);

  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  if (!file.is_image) {
    return (
      <button
        type="button"
        onClick={download}
        disabled={downloadMutation.isPending}
        className="flex max-w-full cursor-pointer items-center gap-2.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm text-gray-900 transition-colors hover:bg-gray-50 disabled:opacity-60"
      >
        <Download aria-hidden className="size-4 shrink-0 text-gray-500" />
        <span className="truncate">{file.filename}</span>
        <span className="shrink-0 text-xs text-gray-500">{formatFileSize(file.size)}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={`${file.filename} 크게 보기`}
        onClick={() => setIsOpen(true)}
        className="block size-32 cursor-pointer overflow-hidden rounded-lg border border-gray-200 bg-gray-100 sm:size-40"
      >
        {url && <img src={url} alt={file.filename} className="size-full object-cover" />}
      </button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-4xl">
          <DialogTitle className="truncate pr-8 text-base">{file.filename}</DialogTitle>
          <DialogDescription className="sr-only">첨부한 사진</DialogDescription>
          {url && (
            <img src={url} alt={file.filename} className="mx-auto max-h-[72dvh] max-w-full" />
          )}
          <Button variant="outline" onClick={download} className="justify-self-end">
            <Download className="size-4" />
            내려받기
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default FileView;
