import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useRef } from 'react';

import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';

interface ExcelButtonsProps {
  onDownloadTemplate: () => void;
  isDownloading: boolean;
  onSelectFile: (file: File) => void;
  isUploading: boolean;
  uploadLabel?: string;
  /** 있으면 내보내기 버튼을 함께 보여준다 */
  onExport?: () => void;
  isExporting?: boolean;
}

const ExcelButtons = ({
  onDownloadTemplate,
  isDownloading,
  onSelectFile,
  isUploading,
  uploadLabel = '엑셀 업로드',
  onExport,
  isExporting,
}: ExcelButtonsProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <Button variant="outline" onClick={onDownloadTemplate} disabled={isDownloading}>
        <FileSpreadsheet className="size-4" />
        엑셀 양식
      </Button>
      <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={isUploading}>
        {isUploading ? <Spinner className="size-4" /> : <Upload className="size-4" />}
        {uploadLabel}
      </Button>
      {onExport && (
        <Button variant="outline" onClick={onExport} disabled={isExporting}>
          {isExporting ? <Spinner className="size-4" /> : <Download className="size-4" />}
          내보내기
        </Button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // 같은 파일을 고쳐서 다시 고를 수 있게 한다
          if (file) onSelectFile(file);
        }}
      />
    </>
  );
};

export default ExcelButtons;
