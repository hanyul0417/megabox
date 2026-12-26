import { useState } from 'react';

import SharedFileList from './SharedFileList';
import SharedFileUploadForm from './SharedFileUploadForm';

import type { FolderView } from '../model/filterFiles';

const SharedFileManagement = () => {
  const [view, setView] = useState<FolderView>('all');

  return (
    <div className="space-y-8">
      <SharedFileUploadForm defaultFolderId={view === 'all' ? null : view} />
      <div>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">저장된 파일</h2>
        <SharedFileList view={view} onViewChange={setView} />
      </div>
    </div>
  );
};

export default SharedFileManagement;
