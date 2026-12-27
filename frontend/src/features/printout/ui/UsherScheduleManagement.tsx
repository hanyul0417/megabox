import { useUploadShowsMutation } from '../api/queries';

import PagePrint from './PagePrint';
import { PAPER_SETTINGS } from './printouts';
import ShowFileFrame from './ShowFileFrame';
import { useUsherPrintout } from './useUsherPrintout';
import UsherMovieForm from './UsherMovieForm';

import QueryState from '@/shared/components/ui/QueryState';

const UsherScheduleManagement = () => {
  const uploadMutation = useUploadShowsMutation();
  const shows = uploadMutation.data;
  const usher = useUsherPrintout(shows);

  return (
    <ShowFileFrame
      fileName={shows && uploadMutation.variables?.name}
      isPending={uploadMutation.isPending}
      isReady={usher.isReady}
      onSelect={(file) => {
        usher.resetDrafts();
        uploadMutation.mutate(file);
      }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <QueryState query={usher.moviesQuery}>
          <UsherMovieForm {...usher.formProps} />
        </QueryState>
        {usher.isReady ? (
          <PagePrint {...PAPER_SETTINGS.usher} pages={usher.pages} />
        ) : (
          <p className="rounded-xl bg-gray-50 px-4 py-24 text-center text-sm text-muted-foreground">
            모든 영화의 마이너스 시간을 저장하면 출력물이 만들어집니다.
          </p>
        )}
      </div>
    </ShowFileFrame>
  );
};

export default UsherScheduleManagement;
