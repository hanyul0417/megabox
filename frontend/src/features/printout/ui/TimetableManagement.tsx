import { useMemo } from 'react';

import { useUploadShowsMutation } from '../api/queries';
import { buildTimetables } from '../model/timetable';

import PagePrint from './PagePrint';
import ShowFileFrame from './ShowFileFrame';
import TimetableSheet from './TimetableSheet';

const TimetableManagement = () => {
  const uploadMutation = useUploadShowsMutation();
  const shows = uploadMutation.data;
  const pages = useMemo(
    () =>
      buildTimetables(shows ?? []).map((timetable) => ({
        key: timetable.date,
        content: <TimetableSheet timetable={timetable} />,
      })),
    [shows],
  );

  return (
    <ShowFileFrame
      fileName={shows && uploadMutation.variables?.name}
      isPending={uploadMutation.isPending}
      isReady={pages.length > 0}
      onSelect={(file) => uploadMutation.mutate(file)}
    >
      <PagePrint copies={1} pages={pages} />
    </ShowFileFrame>
  );
};

export default TimetableManagement;
