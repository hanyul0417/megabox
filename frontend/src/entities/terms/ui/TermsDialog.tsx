import { useState } from 'react';

import { useTermsQuery } from '../api/queries';

import type { ReactNode } from 'react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/components/ui/dialog';
import QueryState from '@/shared/components/ui/QueryState';

/** 약관 전문 보기. children 은 여는 버튼 */
const TermsDialog = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState(false);
  const termsQuery = useTermsQuery(open);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>이용약관 · 개인정보 안내</DialogTitle>
          <DialogDescription>
            {termsQuery.data ? `${termsQuery.data.version.replaceAll('-', '.')} 시행` : ' '}
          </DialogDescription>
        </DialogHeader>
        <QueryState query={termsQuery}>
          <div className="space-y-7">
            {termsQuery.data?.items.map(({ key, title, body }) => (
              <section key={key}>
                <h3 className="text-[15px] font-bold text-gray-900">{title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed whitespace-pre-line text-gray-700">
                  {body}
                </p>
              </section>
            ))}
          </div>
        </QueryState>
      </DialogContent>
    </Dialog>
  );
};

export default TermsDialog;
