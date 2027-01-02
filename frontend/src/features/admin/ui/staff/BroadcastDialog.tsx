import { useState } from 'react';
import { toast } from 'sonner';

import { useBroadcastContactsQuery, useSendBroadcastMutation } from '../../api/queries';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Textarea } from '@/shared/components/ui/textarea';

const ALL = 'all';
const MAX_TITLE = 150;
const MAX_CONTENT = 500;

interface BroadcastDialogProps {
  /** 없으면 전체 직원 */
  userId?: number;
  onClose: () => void;
}

const BroadcastDialog = ({ userId, onClose }: BroadcastDialogProps) => {
  const [target, setTarget] = useState(userId ? String(userId) : ALL);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const { data: contacts = [] } = useBroadcastContactsQuery();
  const mutation = useSendBroadcastMutation();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(
      {
        target: target === ALL ? 'all' : 'user',
        user_id: target === ALL ? undefined : Number(target),
        title: title.trim(),
        content: content.trim(),
      },
      { onSuccess: onClose, onError: (error) => toast.error(getErrorMessage(error)) },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>알림 보내기</DialogTitle>
            <DialogDescription>받은 사람의 알림 목록에 표시됩니다.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="broadcast-target">받는 사람</Label>
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger id="broadcast-target" className="w-full">
                <SelectValue placeholder="불러오는 중" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>전체 직원</SelectItem>
                {contacts.map(({ id, name, position }) => (
                  <SelectItem key={id} value={String(id)}>
                    {name} ({position})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="broadcast-title">제목</Label>
            <Input
              id="broadcast-title"
              maxLength={MAX_TITLE}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="broadcast-content">내용</Label>
            <Textarea
              id="broadcast-content"
              rows={5}
              maxLength={MAX_CONTENT}
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <p className="text-right text-xs text-gray-500 tabular-nums">
              {content.length} / {MAX_CONTENT}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
              취소
            </Button>
            <Button type="submit" disabled={mutation.isPending || !title.trim() || !content.trim()}>
              {target === ALL ? '전체에게 보내기' : '보내기'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default BroadcastDialog;
