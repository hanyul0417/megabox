/** 크루 화면의 배경 그림 — 하늘 아래 겹친 언덕. 부모를 relative 로 두고 바닥에 깐다. */
export function HillScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 420"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={className}
    >
      <circle cx="810" cy="116" r="58" fill="#fff" />
      <path d="M0 262C190 168 370 172 560 246s420 86 640-34v208H0Z" fill="#b9dfee" />
      <path d="M0 330c220-92 430-72 640-14s380 44 560-46v150H0Z" fill="#c9e2a0" />
      <path d="M0 392c180-60 380-66 600-28s430 32 600-22v78H0Z" fill="#a8cf6a" />
    </svg>
  );
}
