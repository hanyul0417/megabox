import ContractView from './ContractView';
import ResignationView from './ResignationView';

import type { AnyDocumentDTO } from '../api/dto';

const DocumentView = ({ document }: { document: AnyDocumentDTO }) =>
  'resignation' in document ? (
    <ResignationView document={document} />
  ) : (
    <ContractView document={document} />
  );

export default DocumentView;
