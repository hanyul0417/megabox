import { describe, expect, it } from 'vitest';

import { filterFiles } from './filterFiles';

import type { SharedFileDTO } from '../api/dto';

const file = (
  id: number,
  original_filename: string,
  folder_id: number | null,
  description: string | null = null,
): SharedFileDTO => ({
  id,
  original_filename,
  folder_id,
  description,
  file_size: 1,
  created_at: '2026-12-26T00:00:00',
});

const files = [
  file(1, '발주 양식.xlsx', 10, '12월 매점'),
  file(2, 'Safety.PDF', null),
  file(3, '재고표.xlsx', 20),
];
const ids = (view: 'all' | number | null, search = '') =>
  filterFiles(files, view, search).map((f) => f.id);

describe('filterFiles', () => {
  it('폴더별로 거른다', () => {
    expect(ids('all')).toEqual([1, 2, 3]);
    expect(ids(10)).toEqual([1]);
    expect(ids(null)).toEqual([2]);
  });

  it('검색은 폴더와 상관없이 파일명과 설명에서 찾는다', () => {
    expect(ids(20, 'safety')).toEqual([2]);
    expect(ids('all', '매점')).toEqual([1]);
    expect(ids('all', '  매점   발주 ')).toEqual([1]);
    expect(ids('all', '재고'.normalize('NFD'))).toEqual([3]);
    expect(ids(10, '   ')).toEqual([1]);
  });
});
