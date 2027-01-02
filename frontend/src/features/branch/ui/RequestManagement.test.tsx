import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';

import * as service from '../api/service';

import RequestManagement from './RequestManagement';

import type { BranchMessageDTO, DevRequestDTO } from '../api/dto';

vi.mock('../api/service');
vi.stubGlobal('matchMedia', () => ({ matches: false }));

const REQUEST: DevRequestDTO = {
  id: 5,
  branch: '진천',
  author_name: '김진천',
  title: '재고 버튼',
  kind: 'bug',
  screen: '',
  content: '버튼이 안 눌려요',
  urgency: 'urgent',
  desired_date: null,
  status: 'received',
  status_reason: '',
  due_date: null,
  created_at: '2027-01-02T10:00:00',
  files: [],
  unread: 2,
  can_edit: false,
  can_change_status: true,
};
const COMMENT: BranchMessageDTO = {
  id: 9,
  kind: 'text',
  branch: '진천',
  sender_name: '김진천',
  sender_gender: null,
  sender_photo: null,
  content: '확인 부탁드려요',
  file: null,
  is_mine: false,
  is_deleted: false,
  created_at: '2027-01-02T10:05:00',
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(service.getDevRequests).mockResolvedValue([REQUEST]);
  vi.mocked(service.getDevRequest).mockResolvedValue(REQUEST);
  vi.mocked(service.getBranchMessages).mockResolvedValue({
    messages: [COMMENT],
    has_more: false,
    other_read_id: null,
  });
  vi.mocked(service.sendBranchMessage).mockResolvedValue(undefined);
  vi.mocked(service.markBranchRead).mockResolvedValue(undefined);
  vi.mocked(service.createDevRequest).mockResolvedValue(REQUEST);
});

const renderScreen = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <RequestManagement />
      </MemoryRouter>
    </QueryClientProvider>,
  );

it('의뢰를 열면 댓글을 읽음으로 표시하고 댓글을 달 수 있다', async () => {
  renderScreen();
  fireEvent.click(await screen.findByText('재고 버튼'));

  expect(await screen.findByText('확인 부탁드려요')).toBeTruthy();
  expect(screen.getByText('상태 변경')).toBeTruthy();
  await waitFor(() => expect(service.markBranchRead).toHaveBeenCalledWith(5, 9));

  const input = screen.getByPlaceholderText<HTMLTextAreaElement>('댓글 입력');
  fireEvent.change(input, { target: { value: '어느 화면인가요?' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() =>
    expect(service.sendBranchMessage).toHaveBeenCalledWith(5, '어느 화면인가요?'),
  );
  await waitFor(() => expect(input.value).toBe(''));
});

it('의뢰를 등록하면 그 의뢰가 열린다', async () => {
  renderScreen();
  fireEvent.click(await screen.findByText('의뢰하기'));
  fireEvent.change(screen.getByLabelText('제목'), { target: { value: '새 의뢰' } });
  fireEvent.change(screen.getByLabelText('내용'), { target: { value: '내용입니다' } });
  fireEvent.click(screen.getByText('등록', { selector: 'button' }));

  expect(await screen.findByText('버튼이 안 눌려요')).toBeTruthy();
  expect(vi.mocked(service.createDevRequest).mock.calls[0][0]).toMatchObject({
    title: '새 의뢰',
    kind: 'feature',
    desired_date: null,
  });
});
