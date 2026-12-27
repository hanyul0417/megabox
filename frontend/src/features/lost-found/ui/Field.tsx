import type { ReactNode } from 'react';

import { Label } from '@/shared/components/ui/label';
import { cn } from '@/shared/lib/utils';

interface FieldProps {
  id: string;
  label: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}

const Field = ({ id, label, optional, className, children }: FieldProps) => (
  <div className={cn('min-w-0 space-y-1.5', className)}>
    <Label htmlFor={id}>
      {label}
      {optional && <span className="font-normal text-gray-500">(선택)</span>}
    </Label>
    {children}
  </div>
);

export default Field;
