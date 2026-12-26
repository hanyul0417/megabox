import { useSearchParams } from 'react-router';

import FileExplorer from './FileExplorer';
import SharedFileUploadForm from './SharedFileUploadForm';

const SharedFileManagement = () => {
  // 열린 폴더를 주소에 담아 뒤로 가기로 폴더에서 나올 수 있게 한다
  const [params, setParams] = useSearchParams();
  const folderId = Number(params.get('folder')) || null;

  return (
    <div className="space-y-8">
      <SharedFileUploadForm defaultFolderId={folderId} />
      <div>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">저장된 파일</h2>
        <FileExplorer
          folderId={folderId}
          onOpenFolder={(id) => setParams(id === null ? {} : { folder: String(id) })}
        />
      </div>
    </div>
  );
};

export default SharedFileManagement;
