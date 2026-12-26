import type { SharedFileDTO } from '../api/dto';

/** 보고 있는 폴더: 전체 / 미분류(null) / 폴더 id */
export type FolderView = 'all' | number | null;

const normalize = (text: string) => text.normalize('NFC').toLowerCase();

/** 검색어가 있으면 폴더와 상관없이 전체에서 파일명·설명을 찾고, 없으면 폴더로 거른다 */
export const filterFiles = (
  files: SharedFileDTO[],
  view: FolderView,
  search: string,
): SharedFileDTO[] => {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  if (words.length > 0) {
    return files.filter((file) => {
      const text = normalize(`${file.original_filename} ${file.description ?? ''}`);
      return words.every((word) => text.includes(word));
    });
  }
  return view === 'all' ? files : files.filter((file) => file.folder_id === view);
};
