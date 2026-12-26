import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './providers/App';
import './global/index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// 새 배포 후 열려 있던 탭이 사라진 화면 파일을 요청하면 한 번만 새로고침해 최신 버전을 받는다
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'chunk-reload-at';
  if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 60_000) return;
  sessionStorage.setItem(KEY, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

// PWA 설치 + 웹 푸시 수신을 위한 서비스워커 등록
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('서비스워커 등록 실패:', err);
    });
  });
}
