import { Check } from 'lucide-react';
import { toast } from 'sonner';

import { useVoteMutation } from '../api/queries';
import { toggleOption } from '../model/poll';

import type { PollDTO } from '../api/dto';

import { getErrorMessage } from '@/shared/api/error';
import { cn } from '@/shared/lib/utils';

/** 게시글 상세의 투표. 항목을 누르면 바로 저장된다. */
export function PollCard({ postId, poll }: { postId: number; poll: PollDTO }) {
  const { mutate, isPending } = useVoteMutation(postId);
  const selected = poll.options.filter((o) => o.voted_by_me).map((o) => o.id);

  const info = [
    poll.multiple && '여러 개 선택',
    poll.anonymous && '익명',
    poll.closes_on && !poll.is_closed && `${poll.closes_on.slice(5).replace('-', '.')} 마감`,
  ].filter(Boolean);

  const handleVote = (id: number) =>
    mutate(toggleOption(selected, id, poll.multiple), {
      onError: (err) => toast.error(getErrorMessage(err)),
    });

  return (
    <section
      aria-label="투표"
      className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4"
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="font-semibold text-gray-900">{poll.is_closed ? '마감된 투표' : '투표'}</p>
        {info.length > 0 && <p className="text-[13px] text-gray-500">{info.join(' · ')}</p>}
      </div>

      <ul className="flex flex-col gap-2">
        {poll.options.map((option) => {
          const percent = poll.voter_count ? (option.count / poll.voter_count) * 100 : 0;
          return (
            <li key={option.id}>
              <button
                type="button"
                aria-pressed={option.voted_by_me}
                disabled={isPending || poll.is_closed}
                onClick={() => handleVote(option.id)}
                className={cn(
                  'relative w-full overflow-hidden rounded-xl border px-4 py-3 text-left transition-colors',
                  option.voted_by_me ? 'border-mega' : 'border-gray-200',
                  !poll.is_closed && !option.voted_by_me && 'hover:border-gray-300',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'absolute inset-y-0 left-0 transition-[width] duration-300',
                    option.voted_by_me ? 'bg-mega-light' : 'bg-gray-100',
                  )}
                  style={{ width: `${percent}%` }}
                />
                <span className="relative flex items-center gap-2 text-[15px]">
                  <span className="min-w-0 flex-1 font-medium break-words text-gray-900">
                    {option.text}
                  </span>
                  {option.voted_by_me && <Check className="size-4 shrink-0 text-mega" />}
                  <span className="shrink-0 text-sm text-gray-600 tabular-nums">
                    {option.count}명
                  </span>
                </span>
              </button>
              {option.voters.length > 0 && (
                <p className="mt-1 px-1 text-[13px] break-keep text-gray-500">
                  {option.voters.join(', ')}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <p className="text-[13px] text-gray-500">{poll.voter_count}명 참여</p>
    </section>
  );
}
