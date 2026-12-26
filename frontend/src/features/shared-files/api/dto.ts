export interface SharedFileDTO {
  id: number;
  /** null 이면 미분류 */
  folder_id: number | null;
  original_filename: string;
  file_size: number;
  description: string | null;
  created_at: string;
}

export interface UploadSharedFileRequestDTO {
  file: File;
  description: string;
  folder_id: number | null;
}

export interface SharedFolderDTO {
  id: number;
  name: string;
}

export interface DeleteSharedFolderRequestDTO {
  id: number;
  /** true 면 안의 파일까지 영구 삭제, false 면 미분류로 이동 */
  deleteFiles: boolean;
  /** 사용자가 확인한 파일 수 — 그 사이 바뀌었으면 서버가 삭제를 중단한다 */
  expectedFiles: number;
}

export interface MoveSharedFilesRequestDTO {
  file_ids: number[];
  folder_id: number | null;
}
