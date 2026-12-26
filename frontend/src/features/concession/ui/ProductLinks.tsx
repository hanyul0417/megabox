import { Search, X } from 'lucide-react';
import { useState } from 'react';

import { useProductsQuery } from '../api/queries';
import { QUANTITY_DECIMALS } from '../model/number';

import NumberInput from './NumberInput';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';

const MAX_RESULTS = 30;

export interface ProductLink {
  productId: number;
  code: string;
  name: string;
  quantity: string;
}

interface ProductLinksProps {
  links: ProductLink[];
  onChange: (links: ProductLink[]) => void;
}

/** 재고 품목이 어떤 상품에서 몇 개씩 빠지는지 연결한다 */
const ProductLinks = ({ links, onChange }: ProductLinksProps) => {
  const [search, setSearch] = useState('');
  const { data: products = [] } = useProductsQuery();

  const keyword = search.trim().toLowerCase();
  const results = keyword
    ? products
        .filter(
          (product) =>
            `${product.code} ${product.name}`.toLowerCase().includes(keyword) &&
            !links.some(({ productId }) => productId === product.id),
        )
        .slice(0, MAX_RESULTS)
    : [];

  const add = ({ id, code, name }: (typeof products)[number]) => {
    onChange([...links, { productId: id, code, name, quantity: '1' }]);
    setSearch('');
  };

  return (
    <fieldset>
      <legend className="text-sm font-medium">연결 상품</legend>
      <p className="mt-0.5 mb-2 text-xs text-gray-500">
        상품 1개가 팔릴 때 이 품목이 몇 개 빠지는지 적습니다.
      </p>
      <div className="relative">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="연결할 상품 검색"
          placeholder="상품코드나 메뉴명으로 찾아 추가"
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            // 상품코드를 입력하고 Enter 로 바로 추가한다 (창이 저장되지 않게 막는다)
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            const exact = results.find(({ code }) => code.toLowerCase() === keyword);
            const target = exact ?? (results.length === 1 ? results[0] : undefined);
            if (target) add(target);
          }}
        />
      </div>

      {keyword && (
        <ul className="mt-1 max-h-44 overflow-y-auto rounded-lg border border-gray-200">
          {results.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                className="flex w-full gap-3 px-3 py-2 text-left text-sm hover:bg-mega-soft focus-visible:bg-mega-soft focus-visible:outline-none"
                onClick={() => add(product)}
              >
                <span className="shrink-0 text-gray-500 tabular-nums">{product.code}</span>
                <span className="text-gray-900">{product.name}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-3 py-2 text-sm text-muted-foreground">
              {products.length === 0
                ? '상품 메뉴에서 상품을 먼저 등록해 주세요.'
                : '추가할 상품이 없습니다.'}
            </li>
          )}
        </ul>
      )}

      {links.length > 0 && (
        <ul className="mt-2 max-h-52 space-y-2 overflow-y-auto p-0.5">
          {links.map((link) => (
            <li key={link.productId} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="mr-2 text-gray-500 tabular-nums">{link.code}</span>
                <span className="font-medium text-gray-900">{link.name}</span>
              </span>
              <NumberInput
                aria-label={`${link.name} 차감 수량`}
                className="w-20 shrink-0"
                decimals={QUANTITY_DECIMALS}
                value={link.quantity}
                onChange={(quantity) =>
                  onChange(
                    links.map((item) =>
                      item.productId === link.productId ? { ...item, quantity } : item,
                    ),
                  )
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-gray-400"
                aria-label={`${link.name} 연결 빼기`}
                onClick={() =>
                  onChange(links.filter(({ productId }) => productId !== link.productId))
                }
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
};

export default ProductLinks;
