import { Palette } from 'lucide-react';
import { useState } from 'react';

import MyColorDialog from './MyColorDialog';

import type { HandoverAdminDTO } from '../api/dto';
import type { GetAuthorColor } from '../model/authorColors';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

interface AuthorLegendProps {
  admins: HandoverAdminDTO[];
  getColor: GetAuthorColor;
  myId: number | undefined;
  className?: string;
}

/** 작성자별 색상 안내 + 내 색상 변경 */
const AuthorLegend = ({ admins, getColor, myId, className }: AuthorLegendProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const me = admins.find((admin) => admin.id === myId);

  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2', className)}>
      <ul aria-label="작성자 색상" className="flex flex-wrap gap-x-4 gap-y-2">
        {admins.map((admin) => (
          <li key={admin.id} className="flex items-center gap-1.5 text-xs text-gray-600">
            <span style={getColor(admin.id)} className="size-3 rounded-full" />
            {admin.name}
          </li>
        ))}
      </ul>
      {me && (
        <Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
          <Palette className="size-4" />내 색상
        </Button>
      )}
      {me && isOpen && <MyColorDialog admins={admins} me={me} onClose={() => setIsOpen(false)} />}
    </div>
  );
};

export default AuthorLegend;
