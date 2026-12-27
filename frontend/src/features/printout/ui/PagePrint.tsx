import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/shared/lib/utils';

type Orientation = 'landscape' | 'portrait';
type Paper = 'A4' | 'A3';

/** A4 (mm) */
const PAGE_SIZE = {
  landscape: { width: 297, height: 210 },
  portrait: { width: 210, height: 297 },
};
const PX_PER_MM = 96 / 25.4;
/** 내용은 A4 크기로 그리고, 인쇄할 때 용지에 맞춰 키우는 배율 */
const PAPER_SCALE: Record<Paper, number> = { A4: 1, A3: 420 / 297 };

/** 인쇄할 때는 화면 대신 print-root 만 내보낸다 */
const getPrintStyle = (paper: Paper, orientation: Orientation) => `
@page { size: ${paper} ${orientation}; margin: 0; }
@media print {
  html, body { height: auto !important; min-height: 0 !important; margin: 0 !important; background: #fff !important; }
  body > :not(.print-root) { display: none !important; }
  .print-root { display: block !important; }
  .print-root > * + * { break-before: page; }
}`;

interface PageProps {
  orientation: Orientation;
  copies: 1 | 2;
  children: ReactNode;
}

/** A4 한 장. 2장이면 같은 내용을 좌우에 한 번씩 넣고 가운데에 자르는 선을 둔다 */
const Page = ({ orientation, copies, children }: PageProps) => (
  <div
    className="flex overflow-hidden bg-white text-gray-900 [print-color-adjust:exact]"
    style={{
      width: `${PAGE_SIZE[orientation].width}mm`,
      height: `${PAGE_SIZE[orientation].height}mm`,
    }}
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

export interface PagePrintProps {
  /** 인쇄 용지 (기본 A4). A3 는 A4 크기로 만든 내용을 용지에 꽉 차게 키운다 */
  paper?: Paper;
  /** 용지 방향 (기본 가로) */
  orientation?: Orientation;
  /** 1: A4 한 장을 통째로 사용, 2: 반으로 잘라 쓰도록 같은 내용을 2장 */
  copies: 1 | 2;
  /** 한 칸(안쪽 여백 6mm)에 들어갈 내용. 하나가 용지 한 장이 된다 */
  pages: { key: string; content: ReactNode }[];
}

/** 출력물의 미리보기. 인쇄 결과와 똑같은 모양을 칸 너비에 맞춰 보여준다 */
export const PagePreview = ({
  orientation = 'landscape',
  copies,
  pages,
}: Omit<PagePrintProps, 'paper'>) => {
  const { width, height } = PAGE_SIZE[orientation];
  const previewRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  // 실제 크기로 그린 뒤 칸 너비에 맞춰 줄여서 인쇄 결과와 똑같이 보여준다
  useEffect(() => {
    const preview = previewRef.current;
    if (!preview) return;
    const observer = new ResizeObserver(([entry]) =>
      setScale(entry.contentRect.width / (width * PX_PER_MM)),
    );
    observer.observe(preview);
    return () => observer.disconnect();
  }, [width]);

  return (
    <div
      ref={previewRef}
      // 세로 용지는 화면을 다 채우면 너무 길어진다
      className={cn('space-y-4', orientation === 'portrait' && 'mx-auto w-full max-w-3xl')}
    >
      {pages.map(({ key, content }) => (
        <div
          key={key}
          className="overflow-hidden rounded-lg shadow-md ring-1 ring-gray-200"
          style={{ height: `${height * scale}mm` }}
        >
          <div className="origin-top-left" style={{ transform: `scale(${scale})` }}>
            <Page orientation={orientation} copies={copies}>
              {content}
            </Page>
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * 화면에는 보이지 않는 인쇄용 내용. 용지 설정이 겹치지 않게 한 번에 하나만 둔다.
 * 이 컴포넌트가 있는 동안 window.print() 를 부르면 출력물만 인쇄된다.
 */
export const PrintPages = ({
  paper = 'A4',
  orientation = 'landscape',
  copies,
  pages,
}: PagePrintProps) => {
  const { width, height } = PAGE_SIZE[orientation];
  const paperScale = PAPER_SCALE[paper];

  return createPortal(
    <div className="print-root hidden">
      <style>{getPrintStyle(paper, orientation)}</style>
      {pages.map(({ key, content }) => (
        <div
          key={key}
          className="overflow-hidden"
          style={{ width: `${width * paperScale}mm`, height: `${height * paperScale}mm` }}
        >
          <div className="origin-top-left" style={{ transform: `scale(${paperScale})` }}>
            <Page orientation={orientation} copies={copies}>
              {content}
            </Page>
          </div>
        </div>
      ))}
    </div>,
    document.body,
  );
};

/** 출력물 하나짜리 화면의 미리보기 + 인쇄 */
const PagePrint = (props: PagePrintProps) => (
  <>
    <PagePreview {...props} />
    <PrintPages {...props} />
  </>
);

export default PagePrint;
