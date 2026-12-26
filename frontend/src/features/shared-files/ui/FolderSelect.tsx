import { FolderPlus } from 'lucide-react';
import { useState } from 'react';

import { useSharedFoldersQuery } from '../api/queries';

import FolderNameDialog from './FolderNameDialog';

import { Button } from '@/shared/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';

const UNFILED = 'none';

interface FolderSelectProps {
  id?: string;
  /** null 이면 미분류 */
  value: number | null;
  onChange: (folderId: number | null) => void;
  disabled?: boolean;
}

/** 폴더 선택 + 새 폴더 만들기 (만들면 바로 선택된다) */
const FolderSelect = ({ id, value, onChange, disabled }: FolderSelectProps) => {
  const { data: folders = [] } = useSharedFoldersQuery();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <Select
        value={value === null ? UNFILED : String(value)}
        onValueChange={(v) => onChange(v === UNFILED ? null : Number(v))}
        disabled={disabled}
      >
        <SelectTrigger id={id} aria-label="폴더" className="min-w-0 flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UNFILED}>미분류</SelectItem>
          {folders.map((folder) => (
            <SelectItem key={folder.id} value={String(folder.id)}>
              {folder.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="outline"
        onClick={() => setIsCreateOpen(true)}
        disabled={disabled}
      >
        <FolderPlus className="size-4" />새 폴더
      </Button>

      {isCreateOpen && (
        <FolderNameDialog
          onSaved={(folder) => onChange(folder.id)}
          onClose={() => setIsCreateOpen(false)}
        />
      )}
    </div>
  );
};

export default FolderSelect;
