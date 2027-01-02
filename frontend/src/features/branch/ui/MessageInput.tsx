import { Paperclip } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { useSendMessageMutation } from '../api/queries';
import { getFileError } from '../model/request';

import { Button } from '@/shared/components/ui/button';
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

const MAX_LENGTH = 2000;
/** 휴대폰에서는 Enter 로 줄을 바꾼다 */
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

interface MessageInputProps {
  threadId: number;
  label: string;
  submitLabel: string;
}

/** 댓글과 채팅 입력. Enter 로 보내고 Shift+Enter 로 줄을 바꾼다 */
const MessageInput = ({ threadId, label, submitLabel }: MessageInputProps) => {
  const [text, setText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const { mutate: send, isPending } = useSendMessageMutation(threadId);

  const submit = () => {
    const content = text.trim();
    if (!content || isPending) return;
    send(content, { onSuccess: () => setText('') });
  };

  const sendFile = (file?: File) => {
    if (!file || isPending) return;
    const error = getFileError(file);
    if (error) toast.error(error);
    else send(file);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex items-end gap-2"
    >
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="파일 보내기"
        disabled={isPending}
        onClick={() => fileRef.current?.click()}
      >
        <Paperclip className="size-4" />
      </Button>
      <input
        ref={fileRef}
        type="file"
        aria-label="보낼 파일"
        className="hidden"
        onChange={(e) => {
          sendFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Textarea
        aria-label={label}
        placeholder={`${label} 입력`}
        className="max-h-40 min-h-10 flex-1 py-2"
        rows={1}
        maxLength={MAX_LENGTH}
        value={text}
        readOnly={isPending}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          const file = e.clipboardData.files[0];
          if (!file) return;
          e.preventDefault();
          sendFile(file);
        }}
        onKeyDown={(e) => {
          // 한글 조합 중의 Enter 는 글자를 확정하는 것이다
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || isTouch()) return;
          e.preventDefault();
          submit();
        }}
      />
      <Button type="submit" disabled={!text.trim() || isPending}>
        {isPending ? <Spinner className="size-4" /> : submitLabel}
      </Button>
    </form>
  );
};

export default MessageInput;
