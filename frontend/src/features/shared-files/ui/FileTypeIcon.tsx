import {
  File,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Presentation,
  type LucideIcon,
} from 'lucide-react';

import { cn } from '@/shared/lib/utils';

const TYPES: { extensions: string[]; icon: LucideIcon; color: string }[] = [
  { extensions: ['xls', 'xlsx', 'csv', 'cell'], icon: FileSpreadsheet, color: 'text-success' },
  { extensions: ['pdf'], icon: FileText, color: 'text-danger' },
  { extensions: ['ppt', 'pptx', 'show'], icon: Presentation, color: 'text-warning' },
  {
    extensions: ['doc', 'docx', 'hwp', 'hwpx', 'txt'],
    icon: FileText,
    color: 'text-mega-secondary',
  },
  {
    extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'bmp', 'svg'],
    icon: FileImage,
    color: 'text-info',
  },
  { extensions: ['mp4', 'mov', 'avi', 'mkv'], icon: FileVideo, color: 'text-info' },
  { extensions: ['zip', '7z', 'rar', 'alz', 'egg'], icon: FileArchive, color: 'text-gray-500' },
];

/** 확장자에 맞는 파일 아이콘 */
const FileTypeIcon = ({ filename, className }: { filename: string; className?: string }) => {
  const extension = filename.split('.').pop()?.toLowerCase() ?? '';
  const type = TYPES.find(({ extensions }) => extensions.includes(extension));
  const Icon = type?.icon ?? File;
  return (
    <Icon
      aria-hidden
      strokeWidth={1.5}
      className={cn('shrink-0', type?.color ?? 'text-gray-500', className)}
    />
  );
};

export default FileTypeIcon;
