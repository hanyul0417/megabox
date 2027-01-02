import { useState } from 'react';

import { useBranchPeopleQuery, useOpenRoomMutation } from '../api/queries';

import { BranchAvatar } from './BranchAvatar';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import QueryState from '@/shared/components/ui/QueryState';
import SearchBox from '@/shared/components/ui/SearchBox';

interface NewChatDialogProps {
  onClose: () => void;
  onOpened: (threadId: number) => void;
}

/** 상대 지점 관리자를 누르면 1:1 채팅이 열린다. 이미 있으면 그 방으로 간다 */
const NewChatDialog = ({ onClose, onOpened }: NewChatDialogProps) => {
  const [search, setSearch] = useState('');
  const peopleQuery = useBranchPeopleQuery();
  const { mutate: openRoom, isPending } = useOpenRoomMutation();
  const people = (peopleQuery.data ?? []).filter(({ name }) => name.includes(search.trim()));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>1:1 채팅</DialogTitle>
          <DialogDescription>대화할 관리자를 선택하세요.</DialogDescription>
        </DialogHeader>
        <SearchBox label="이름 검색" value={search} onChange={setSearch} />
        <QueryState query={peopleQuery}>
          {people.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {search ? '검색 결과가 없습니다.' : '대화할 수 있는 관리자가 없습니다.'}
            </p>
          ) : (
            <ul className="max-h-[50dvh] divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200">
              {people.map((person) => (
                <li key={person.user_id}>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      openRoom(person.user_id, {
                        onSuccess: ({ thread_id }) => onOpened(thread_id),
                      })
                    }
                    className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none disabled:opacity-60"
                  >
                    <BranchAvatar person={person} className="size-9" />
                    <span className="truncate font-medium text-gray-900">{person.name}</span>
                    <span className="ml-auto shrink-0 text-xs text-gray-500">{person.branch}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </DialogContent>
    </Dialog>
  );
};

export default NewChatDialog;
