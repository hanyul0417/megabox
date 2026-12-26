import SharedFileList from './SharedFileList';
import SharedFileUploadForm from './SharedFileUploadForm';

const SharedFileManagement = () => (
  <div className="space-y-8">
    <SharedFileUploadForm />
    <div>
      <h2 className="mb-3 text-sm font-semibold text-muted-foreground">저장된 파일</h2>
      <SharedFileList />
    </div>
  </div>
);

export default SharedFileManagement;
