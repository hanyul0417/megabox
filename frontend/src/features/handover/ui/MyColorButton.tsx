import { Palette } from 'lucide-react';
import { useState } from 'react';

import MyColorDialog from './MyColorDialog';

import type { HandoverAdminDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';

interface MyColorButtonProps {
  admins: HandoverAdminDTO[];
  myId: number | undefined;
}

const MyColorButton = ({ admins, myId }: MyColorButtonProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const me = admins.find((admin) => admin.id === myId);
  if (!me) return null;

  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        <Palette className="size-4" />내 색상
      </Button>
      {isOpen && <MyColorDialog admins={admins} me={me} onClose={() => setIsOpen(false)} />}
    </>
  );
};

export default MyColorButton;
