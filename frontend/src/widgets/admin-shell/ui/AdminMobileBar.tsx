import { Menu, X } from 'lucide-react';
import { useState } from 'react';

import AdminBrand from './AdminBrand';
import AdminSidebar from './AdminSidebar';

import { NotificationBell } from '@/features/notification';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@/shared/components/ui/sheet';

const iconButton =
  'flex size-11 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-200/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40';

/** 모바일 상단 바 + 메뉴 서랍 (lg 미만) */
const AdminMobileBar = () => {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-app-bg/95 pt-safe backdrop-blur-md lg:hidden">
      <div className="flex h-14 items-center gap-1 px-2">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className={iconButton} aria-label="메뉴 열기">
            <Menu className="size-5" />
          </SheetTrigger>
          <SheetContent
            side="left"
            aria-describedby={undefined}
            className="w-[min(18rem,85vw)] bg-sidebar pt-safe pb-safe"
          >
            <SheetTitle className="sr-only">관리자 메뉴</SheetTitle>
            <AdminSidebar
              onNavigate={() => setOpen(false)}
              action={
                <SheetClose className={iconButton} aria-label="메뉴 닫기">
                  <X className="size-5" />
                </SheetClose>
              }
            />
          </SheetContent>
        </Sheet>
        <div className="min-w-0 flex-1">
          <AdminBrand />
        </div>
        <NotificationBell />
      </div>
    </header>
  );
};

export default AdminMobileBar;
