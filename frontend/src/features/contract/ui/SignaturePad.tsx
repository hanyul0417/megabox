import { useRef, useState, type PointerEvent } from 'react';

import { toPng } from '../model/image';

import { Button } from '@/shared/components/ui/button';

const WIDTH = 800;
const HEIGHT = 360;

interface SignaturePadProps {
  /** 그린 서명(투명 PNG). 비어 있으면 null */
  onChange: (signature: string | null) => void;
}

/** 손가락이나 마우스로 쓰는 서명란 */
const SignaturePad = ({ onChange }: SignaturePadProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const [isEmpty, setIsEmpty] = useState(true);

  const getPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * WIDTH) / rect.width,
      y: ((e.clientY - rect.top) * HEIGHT) / rect.height,
    };
  };

  const drawTo = (point: { x: number; y: number }) => {
    const ctx = canvasRef.current?.getContext('2d');
    const last = lastRef.current;
    if (!ctx || !last) return;
    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastRef.current = point;
  };

  const handleDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastRef.current = getPoint(e);
    drawTo(lastRef.current);
    setIsEmpty(false);
  };

  const handleUp = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!lastRef.current || !ctx) return;
    lastRef.current = null;
    onChange(toPng(ctx.getImageData(0, 0, WIDTH, HEIGHT)));
  };

  const handleClear = () => {
    canvasRef.current?.getContext('2d')?.clearRect(0, 0, WIDTH, HEIGHT);
    setIsEmpty(true);
    onChange(null);
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-xl border border-gray-300 bg-white">
        {isEmpty && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-500">
            여기에 이름을 정자로 써 주세요
          </p>
        )}
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          aria-label="서명란"
          className="relative block w-full cursor-crosshair touch-none"
          onPointerDown={handleDown}
          onPointerMove={(e) => e.isPrimary && drawTo(getPoint(e))}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
        />
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-2"
        disabled={isEmpty}
        onClick={handleClear}
      >
        지우고 다시 쓰기
      </Button>
    </div>
  );
};

export default SignaturePad;
