import type { PropsWithChildren } from 'react';

import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';

interface QueryStateProps extends PropsWithChildren {
  query: { isLoading: boolean; isError: boolean; refetch: () => unknown };
}

/** 불러오는 중 / 실패 화면. 성공하면 children 을 보여준다 */
const QueryState = ({ query, children }: QueryStateProps) => {
  if (query.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-sm text-muted-foreground">
        내용을 불러오지 못했습니다.
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          다시 시도
        </Button>
      </div>
    );
  }
  return children;
};

export default QueryState;
