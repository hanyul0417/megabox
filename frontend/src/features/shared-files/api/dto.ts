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

export interface MoveSharedFilesRequestDTO {
  file_ids: number[];
  folder_id: number | null;
}
