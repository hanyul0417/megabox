import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import type { TermsItemDTO, TermsKey } from '../api/dto';
import type { Agreement } from '../model/agreement';

import { Checkbox } from '@/shared/components/ui/checkbox';
import { cn } from '@/shared/lib/utils';

interface TermsAgreementProps {
  items: TermsItemDTO[];
  value: Agreement;
  onChange: (value: Agreement) => void;
}

/** 약관 항목별 동의. 내용은 항목마다 펼쳐서 볼 수 있다 */
const TermsAgreement = ({ items, value, onChange }: TermsAgreementProps) => {
  const [openKey, setOpenKey] = useState<TermsKey | null>(null);
  const isAllAgreed = items.every(({ key }) => value[key]);

  const agreeAll = (agreed: boolean) =>
    onChange({ ...value, ...Object.fromEntries(items.map(({ key }) => [key, agreed])) });

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200">
      <label className="flex cursor-pointer items-center gap-3 bg-gray-50 px-4 py-3.5">
        <Checkbox
          className="size-5"
          checked={isAllAgreed}
          onCheckedChange={(checked) => agreeAll(checked === true)}
        />
        <span className="text-sm font-semibold text-gray-900">선택 항목까지 모두 동의합니다</span>
      </label>
      <ul className="divide-y divide-gray-100 border-t border-gray-200">
        {items.map(({ key, title, required, summary, body }) => {
          const isOpen = openKey === key;
          return (
            <li key={key}>
              <div className="flex items-start">
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-3.5 pl-4">
                  <Checkbox
                    className="mt-px size-5"
                    checked={value[key]}
                    onCheckedChange={(checked) => onChange({ ...value, [key]: checked === true })}
                  />
                  <span className="min-w-0 text-sm leading-snug">
                    <span className="font-medium text-gray-900">{title}</span>{' '}
                    <span className={required ? 'font-medium text-danger' : 'text-gray-500'}>
                      ({required ? '필수' : '선택'})
                    </span>
                    <span className="mt-1 block text-xs text-gray-500">{summary}</span>
                  </span>
                </label>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-label={`${title} 내용 보기`}
                  onClick={() => setOpenKey(isOpen ? null : key)}
                  className="flex min-h-12 shrink-0 cursor-pointer items-center gap-0.5 px-3 text-xs text-gray-500 hover:text-gray-900"
                >
                  내용
                  <ChevronDown
                    className={cn('size-4 transition-transform', isOpen && 'rotate-180')}
                  />
                </button>
              </div>
              {isOpen && (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label={`${title} 내용`}
                  className="max-h-60 overflow-y-auto border-t border-gray-100 bg-gray-50 px-4 py-3 text-[13px] leading-relaxed whitespace-pre-line text-gray-700"
                >
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default TermsAgreement;
