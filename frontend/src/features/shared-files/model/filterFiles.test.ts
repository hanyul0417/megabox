import { describe, expect, it } from 'vitest';

import { getVisibleItems } from './filterFiles';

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

const folders = [
  { id: 10, name: '매점 발주' },
  { id: 20, name: '재고' },
];
const files = [
  file(1, '발주 양식.xlsx', 10, '12월 매점'),
  file(2, 'Safety.PDF', null),
  file(3, '재고표.xlsx', 20),
];
const ids = (folderId: number | null, search = '') => {
  const visible = getVisibleItems(folders, files, folderId, search);
  return [visible.folders.map((f) => f.id), visible.files.map((f) => f.id)];
};

describe('getVisibleItems', () => {
  it('첫 화면에는 폴더와 미분류 파일, 폴더 안에는 그 폴더의 파일만 보인다', () => {
    expect(ids(null)).toEqual([[10, 20], [2]]);
    expect(ids(10)).toEqual([[], [1]]);
  });

  it('검색은 위치와 상관없이 폴더 이름, 파일명, 설명에서 찾는다', () => {
    expect(ids(20, 'safety')).toEqual([[], [2]]);
    expect(ids(null, '매점')).toEqual([[10], [1]]);
    expect(ids(null, '  매점   발주 ')).toEqual([[10], [1]]);
    expect(ids(10, '재고'.normalize('NFD'))).toEqual([[20], [3]]);
    expect(ids(10, '   ')).toEqual([[], [1]]);
  });
});
