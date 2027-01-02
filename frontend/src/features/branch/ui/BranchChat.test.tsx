import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';

import * as service from '../api/service';

import BranchChat from './BranchChat';

import type { BranchMessageDTO, BranchRoomDTO } from '../api/dto';

vi.mock('../api/service');
// 넓은 화면, 키보드 기기
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query.includes('min-width'),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}));

const LOBBY_ROOM: BranchRoomDTO = {
  thread_id: 0,
  person: null,
  unread: 0,
  last_sender: null,
  last_content: null,
  last_at: null,
};
const PERSON = { user_id: 2, branch: '진천', name: '김진천', gender: null, photo: null };
const MESSAGE: BranchMessageDTO = {
  id: 1,
  kind: 'text',
  branch: '안산',
  sender_name: '나관리',
  sender_gender: null,
  sender_photo: 'me.jpg',
  content: '안녕하세요',
  file: null,
  is_mine: true,
  is_deleted: false,
  created_at: '2027-01-02T10:00:00',
};

const renderChat = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <BranchChat />
      </MemoryRouter>
    </QueryClientProvider>,
  );

URL.createObjectURL = vi.fn(() => 'blob:photo');
URL.revokeObjectURL = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(service.getBranchPhoto).mockResolvedValue(new Blob(['x']));
  vi.mocked(service.getBranchRooms).mockResolvedValue([LOBBY_ROOM]);
  vi.mocked(service.getBranchPeople).mockResolvedValue([PERSON]);
  vi.mocked(service.markBranchRead).mockResolvedValue(undefined);
  vi.mocked(service.sendBranchMessage).mockResolvedValue(undefined);
  vi.mocked(service.getBranchMessages).mockResolvedValue({
    messages: [MESSAGE, { ...MESSAGE, id: 2, content: '이어서' }],
    has_more: false,
    other_read_id: null,
  });
});

it('내가 보낸 메시지에도 이름을 보여주고, 이어 보낸 메시지에는 한 번만 보여준다', async () => {
  renderChat();
  expect(await screen.findByText('이어서')).toBeTruthy();
  expect(screen.getAllByText('안산 · 나관리')).toHaveLength(1);
});

it('상대가 보낸 메시지에 프로필 사진을 보여준다', async () => {
  vi.mocked(service.getBranchMessages).mockResolvedValue({
    messages: [{ ...MESSAGE, is_mine: false, sender_photo: 'peer.jpg' }],
    has_more: false,
    other_read_id: null,
  });
  const { container } = renderChat();
  await waitFor(() => expect(container.querySelector('img[src="blob:photo"]')).toBeTruthy());
  expect(service.getBranchPhoto).toHaveBeenCalledWith('peer.jpg');
});

it('상대를 고르면 1:1 채팅이 열리고 그 방으로 보낸다', async () => {
  vi.mocked(service.openBranchRoom).mockImplementation(() => {
    vi.mocked(service.getBranchRooms).mockResolvedValue([
      LOBBY_ROOM,
      { ...LOBBY_ROOM, thread_id: -3, person: PERSON },
    ]);
    return Promise.resolve({ thread_id: -3 });
  });
  renderChat();
  fireEvent.click(screen.getByText('1:1 채팅'));
  fireEvent.click(await screen.findByText('김진천'));

  expect(await screen.findByText('진천 관리자')).toBeTruthy();
  const input = screen.getByPlaceholderText('메시지 입력');
  fireEvent.change(input, { target: { value: '둘만의 대화' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(service.sendBranchMessage).toHaveBeenCalledWith(-3, '둘만의 대화'));
});
