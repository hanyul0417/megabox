import type { SharedFileDTO, SharedFolderDTO } from '../api/dto';

const normalize = (text: string) => text.normalize('NFC').toLowerCase();

const createMatcher = (search: string) => {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  return (text: string) => {
    const target = normalize(text);
    return words.every((word) => target.includes(word));
  };
};

/**
 * 화면에 보일 폴더와 파일
 * - 검색 중: 위치와 상관없이 전체에서 폴더 이름, 파일명, 설명으로 찾는다
 * - 첫 화면(folderId = null): 모든 폴더 + 미분류 파일
 * - 폴더 안: 그 폴더의 파일
 */
export const getVisibleItems = (
  folders: SharedFolderDTO[],
  files: SharedFileDTO[],
  folderId: number | null,
  search: string,
): { folders: SharedFolderDTO[]; files: SharedFileDTO[] } => {
  if (search.trim()) {
    const matches = createMatcher(search);
    return {
      folders: folders.filter((folder) => matches(folder.name)),
      files: files.filter((file) => matches(`${file.original_filename} ${file.description ?? ''}`)),
    };
  }
  return {
    folders: folderId === null ? folders : [],
    files: files.filter((file) => file.folder_id === folderId),
  };
};
