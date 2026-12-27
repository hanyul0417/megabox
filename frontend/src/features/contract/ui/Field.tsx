import type { ReactNode } from 'react';

import { Label } from '@/shared/components/ui/label';
import { cn } from '@/shared/lib/utils';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

const Field = ({ id, label, hint, error, className, children }: FieldProps) => (
  <div className={cn('min-w-0 space-y-1.5', className)}>
    <Label htmlFor={id}>{label}</Label>
    {children}
    {(error ?? hint) && (
      <p className={cn('text-xs', error ? 'text-danger' : 'text-gray-500')}>{error ?? hint}</p>
    )}
  </div>
);

export default Field;
