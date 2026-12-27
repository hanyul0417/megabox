import { useLogoutMutation } from '@/features/login/api/queries';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';

interface LogoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const LogoutDialog = ({ open, onOpenChange }: LogoutDialogProps) => {
  const { mutate: logout } = useLogoutMutation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-w-sm gap-6">
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">로그아웃할까요?</DialogTitle>
          <DialogDescription>
            다시 이용하려면 아이디와 비밀번호를 입력해야 합니다.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="secondary"
            size="lg"
            className="flex-1"
            onClick={() => onOpenChange(false)}
          >
            취소
          </Button>
          <Button
            size="lg"
            className="flex-1"
            onClick={() => {
              logout();
              onOpenChange(false);
            }}
          >
            로그아웃
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LogoutDialog;
