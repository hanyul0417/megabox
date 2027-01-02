import type { UniformItem, UniformStockDTO } from '../api/dto';

export interface StockGroup {
  /** 체크 남, 여 등. 사이즈가 없는 품목은 빈 글자 */
  name: string;
  options: (UniformStockDTO & { shortName: string })[];
}

export interface StockCategory {
  item: UniformItem;
  label: string;
  groups: StockGroup[];
}

/** 품목 > 종류 > 사이즈로 묶는다. "체크 남 100" → 체크 남 / 100 */
export const groupStock = (stock: UniformStockDTO[]): StockCategory[] => {
  const categories = new Map<UniformItem, StockCategory>();
  for (const option of stock) {
    const { item, category, variant, size } = option;
    const name = size ? variant.slice(0, -size.length).trim() : '';
    let entry = categories.get(item);
    if (!entry) {
      entry = { item, label: category, groups: [] };
      categories.set(item, entry);
    }
    let group = entry.groups.find((candidate) => candidate.name === name);
    if (!group) {
      group = { name, options: [] };
      entry.groups.push(group);
    }
    group.options.push({ ...option, shortName: size ?? variant });
  }
  return [...categories.values()];
};

/** 체크 100 */
export const describeUniform = ({ style, size }: { style: string; size: string | null }) =>
  [style, size].filter(Boolean).join(' ');

export const formatDate = (date: string) => date.replaceAll('-', '.');
