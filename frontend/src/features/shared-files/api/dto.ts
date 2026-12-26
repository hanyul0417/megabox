export interface SharedFileDTO {
  id: number;
  original_filename: string;
  file_size: number;
  description: string | null;
  created_at: string;
}

export interface UploadSharedFileRequestDTO {
  file: File;
  description: string;
}
