import { Check } from 'lucide-react';
import { toast } from 'sonner';

import { useConfirmNoticeMutation, useNoticeConfirmationsQuery } from '../api/queries';

import type { NoticeConfirmUserDTO } from '../api/dto';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';

/** 직원: 공지 확인 버튼 */
export function NoticeConfirmButton({ postId, confirmed }: { postId: number; confirmed: boolean }) {
  const { mutate, isPending } = useConfirmNoticeMutation(postId);

  if (confirmed) {
    return (
      <p className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-mega-soft text-[15px] font-semibold text-mega">
        <Check className="size-4" />
        확인한 공지입니다
      </p>
    );
  }

  return (
    <Button
      onClick={() => mutate(undefined, { onError: (err) => toast.error(getErrorMessage(err)) })}
      disabled={isPending}
      className="h-11 w-full rounded-xl text-[15px]"
    >
      확인했습니다
    </Button>
  );
}

function People({ title, people }: { title: string; people: NoticeConfirmUserDTO[] }) {
  return (
    <div>
      <dt className="text-[13px] font-semibold text-gray-500">
        {title} {people.length}명
      </dt>
      <dd className="mt-1 text-[15px] leading-relaxed break-keep text-gray-900">
        {people.map((p) => p.name).join(', ') || '없음'}
      </dd>
    </div>
  );
}

/** 관리자: 확인 현황 */
export function NoticeConfirmStatus({ postId }: { postId: number }) {
  const { data, isError } = useNoticeConfirmationsQuery(postId);

  if (isError) return <p className="text-sm text-gray-500">확인 현황을 불러오지 못했습니다.</p>;
  if (!data) return null;

  return (
    <section aria-label="공지 확인 현황" className="rounded-xl border border-gray-200 p-4">
      <dl className="flex flex-col gap-3">
        <People title="아직 확인 안 함" people={data.unconfirmed} />
        <People title="확인함" people={data.confirmed} />
      </dl>
    </section>
  );
}
