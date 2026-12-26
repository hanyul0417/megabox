import { useMemo, type ComponentProps } from 'react';

import { useUploadShowsMutation } from '../api/queries';

import PagePrint from './PagePrint';
import ShowFileFrame from './ShowFileFrame';

import type { ShowDTO } from '../api/dto';

interface ShowPrintoutProps {
  /** 컴포넌트 밖에 선언한 함수를 넘긴다 */
  buildPages: (shows: ShowDTO[]) => ComponentProps<typeof PagePrint>['pages'];
  paper?: ComponentProps<typeof PagePrint>['paper'];
  orientation?: ComponentProps<typeof PagePrint>['orientation'];
}

/** 추가 입력 없이 상영시간표 엑셀만 올리면 하루에 한 장씩 나오는 출력물 */
const ShowPrintout = ({ buildPages, paper, orientation }: ShowPrintoutProps) => {
  const uploadMutation = useUploadShowsMutation();
  const shows = uploadMutation.data;
  const pages = useMemo(() => buildPages(shows ?? []), [buildPages, shows]);

  return (
    <ShowFileFrame
      fileName={shows && uploadMutation.variables?.name}
      isPending={uploadMutation.isPending}
      isReady={pages.length > 0}
      onSelect={(file) => uploadMutation.mutate(file)}
    >
      <PagePrint paper={paper} orientation={orientation} copies={1} pages={pages} />
    </ShowFileFrame>
  );
};

export default ShowPrintout;
