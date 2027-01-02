import { formatInput } from '../../model/staffField';

import type { StaffField } from '../../model/staffField';

import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib/utils';

interface FieldInputProps {
  id: string;
  field: StaffField;
  value: string;
  onChange: (value: string) => void;
}

const INPUT_TYPES: Partial<Record<StaffField['type'], string>> = {
  date: 'date',
  number: 'number',
  email: 'email',
  password: 'password',
};

/** 항목 종류에 맞는 입력칸. 고를 것이 정해져 있으면 버튼으로 고른다 */
const FieldInput = ({ id, field, value, onChange }: FieldInputProps) => {
  const { type, label, options, required, unit } = field;

  if (type === 'choice') {
    return (
      <div role="group" aria-labelledby={id} className="flex gap-1.5">
        {options?.map(([option, optionLabel]) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={cn(
              'h-10 min-w-0 flex-1 cursor-pointer rounded-lg border px-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              value === option
                ? 'border-mega bg-mega text-white'
                : 'border-gray-200 text-gray-700 hover:bg-gray-50',
            )}
          >
            {optionLabel}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="relative">
      <Input
        aria-labelledby={id}
        aria-label={label}
        aria-required={required}
        type={INPUT_TYPES[type] ?? 'text'}
        inputMode={type === 'phone' || type === 'ssn' ? 'numeric' : undefined}
        autoComplete={type === 'password' ? 'new-password' : 'off'}
        min={type === 'number' ? 0 : undefined}
        step={field.step}
        maxLength={field.maxLength}
        className={cn(unit && 'pr-12')}
        value={value}
        onChange={(e) => onChange(formatInput(type, e.target.value))}
      />
      {unit && (
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-gray-500">
          {unit}
        </span>
      )}
    </div>
  );
};

export default FieldInput;
