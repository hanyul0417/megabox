import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** A4 가로 (mm) */
const PAGE = { width: 297, height: 210 };
const PX_PER_MM = 96 / 25.4;

/** 인쇄할 때는 화면 대신 print-root 만 A4 가로로 내보낸다 */
const PRINT_STYLE = `
@page { size: A4 landscape; margin: 0; }
@media print {
  html, body { height: auto !important; min-height: 0 !important; margin: 0 !important; background: #fff !important; }
  body > :not(.print-root) { display: none !important; }
  .print-root { display: block !important; }
  .print-root > * + * { break-before: page; }
}`;

interface PageProps {
  copies: 1 | 2;
  children: ReactNode;
}

/** A4 한 장. 2장이면 같은 내용을 좌우에 한 번씩 넣고 가운데에 자르는 선을 둔다 */
const Page = ({ copies, children }: PageProps) => (
  <div
    className="flex overflow-hidden bg-white text-gray-900 [print-color-adjust:exact]"
    style={{ width: `${PAGE.width}mm`, height: `${PAGE.height}mm` }}
  >
    {Array.from({ length: copies }, (_, copy) => (
      <div
        key={copy}
        className="h-full min-w-0 flex-1 border-dashed border-gray-300 not-first:border-l"
        style={{ padding: '6mm' }}
      >
        {children}
      </div>
    ))}
  </div>
);

interface PagePrintProps {
  /** 1: A4 한 장을 통째로 사용, 2: 반으로 잘라 쓰도록 같은 내용을 2장 */
  copies: 1 | 2;
  /** 한 칸(안쪽 여백 6mm)에 들어갈 내용. 하나가 A4 한 장이 된다 */
  pages: { key: string; content: ReactNode }[];
}

/**
 * A4 가로 출력물의 미리보기 + 인쇄.
 * 이 컴포넌트가 화면에 있는 동안 window.print() 를 부르면 출력물만 인쇄된다.
 */
const PagePrint = ({ copies, pages }: PagePrintProps) => {
  const previewRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  // 실제 크기로 그린 뒤 칸 너비에 맞춰 줄여서 인쇄 결과와 똑같이 보여준다
  useEffect(() => {
    const preview = previewRef.current;
    if (!preview) return;
    const observer = new ResizeObserver(([entry]) =>
      setScale(entry.contentRect.width / (PAGE.width * PX_PER_MM)),
    );
    observer.observe(preview);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div ref={previewRef} className="space-y-4">
        {pages.map(({ key, content }) => (
          <div
            key={key}
            className="overflow-hidden rounded-lg shadow-md ring-1 ring-gray-200"
            style={{ height: `${PAGE.height * scale}mm` }}
          >
            <div className="origin-top-left" style={{ transform: `scale(${scale})` }}>
              <Page copies={copies}>{content}</Page>
            </div>
          </div>
        ))}
      </div>
      {createPortal(
        <div className="print-root hidden">
          <style>{PRINT_STYLE}</style>
          {pages.map(({ key, content }) => (
            <Page key={key} copies={copies}>
              {content}
            </Page>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
};

export default PagePrint;
