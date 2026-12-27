import { useMemo } from 'react';

import { useUploadShowsMutation } from '../api/queries';

import PagePrint, { type PagePrintProps } from './PagePrint';
import ShowFileFrame from './ShowFileFrame';

import type { ShowDTO } from '../api/dto';

interface ShowPrintoutProps extends Omit<PagePrintProps, 'pages'> {
  /** 컴포넌트 밖에 선언한 함수를 넘긴다 */
  buildPages: (shows: ShowDTO[]) => PagePrintProps['pages'];
}

/** 추가 입력 없이 상영시간표 엑셀만 올리면 하루에 한 장씩 나오는 출력물 */
const ShowPrintout = ({ buildPages, ...paperSettings }: ShowPrintoutProps) => {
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
      <PagePrint {...paperSettings} pages={pages} />
    </ShowFileFrame>
  );
};

export default ShowPrintout;
