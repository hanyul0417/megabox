import { useCallback, useEffect, useRef, useState } from 'react';
import { RouterProvider } from 'react-router';

import '../global/App.css';
import { restoreLogin } from '../model/restoreLogin';
import { router } from '../routes/router';

import QueryProvider from './QueryProvider';
import ToastProvider from './ToastProvider';

import { Button } from '@/shared/components/ui/button';
import { useAuthStore } from '@/shared/model/authStore';

function AppInner() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [status, setStatus] = useState<'loading' | 'ready' | 'offline'>(
    isAuthenticated ? 'ready' : 'loading',
  );
  const isStartedRef = useRef(false);

  const restore = useCallback(async () => {
    setStatus('loading');
    setStatus(await restoreLogin());
  }, []);

  useEffect(() => {
    // StrictMode 에서 두 번 실행되지 않게 한다
    if (isStartedRef.current || status === 'ready') return;
    isStartedRef.current = true;
    void restore();
  }, [restore, status]);

  if (status === 'offline') {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-gray-900">
          서버에 연결하지 못했습니다.
          <br />
          인터넷 연결을 확인한 뒤 다시 시도해 주세요.
        </p>
        <Button onClick={() => void restore()}>다시 시도</Button>
      </div>
    );
  }

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-4 border-mega border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <RouterProvider router={router} />;
}

function App() {
  return (
    <QueryProvider>
      <ToastProvider>
        <AppInner />
      </ToastProvider>
    </QueryProvider>
  );
}

export default App;
