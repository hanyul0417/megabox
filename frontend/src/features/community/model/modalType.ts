import type { CommunityCategoryDTO } from '../api/dto';

export interface PostModalProps {
  mode: 'create' | 'edit';
  category: CommunityCategoryDTO;
  initialData?: {
    title: string;
    content: string;
  };
  onSubmit: (data: { title: string; content: string }) => Promise<void>;
  onClose: () => void;
}
