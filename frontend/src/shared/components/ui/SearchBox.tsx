import { Search } from 'lucide-react';

import { Input } from '@/shared/components/ui/input';

interface SearchBoxProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

const SearchBox = ({ label, value, onChange }: SearchBoxProps) => (
  <div className="relative w-full sm:w-56">
    <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
    <Input
      type="search"
      aria-label={label}
      placeholder={label}
      className="pl-9"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  </div>
);

export default SearchBox;
