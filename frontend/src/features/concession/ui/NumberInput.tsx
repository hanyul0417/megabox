import { cleanNumberText } from '../model/number';

import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib/utils';

interface NumberInputProps extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  /** 허용하는 소수 자리 수 */
  decimals: number;
}

const NumberInput = ({ value, onChange, decimals, className, ...props }: NumberInputProps) => (
  <Input
    inputMode={decimals > 0 ? 'decimal' : 'numeric'}
    autoComplete="off"
    className={cn('text-right tabular-nums', className)}
    value={value}
    onChange={(e) => {
      const text = cleanNumberText(e.target.value, decimals);
      if (text !== null) onChange(text);
    }}
    // 기본값 뒤에 숫자가 덧붙지 않도록 칸을 누르면 전체를 선택한다
    onFocus={(e) => e.target.select()}
    {...props}
  />
);

export default NumberInput;
