import { useState } from 'react';

import { Input } from './input';

import { hexToHsv, hsvToHex, parseHex, type Hsv } from '@/shared/lib/color';

interface ColorPickerProps {
  /** '#rrggbb' */
  value: string;
  onChange: (hex: string) => void;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

const HUE_GRADIENT =
  'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)';

/** 눈으로 보며 고르는 색상 선택기 (#000000 ~ #ffffff 전체) */
const ColorPicker = ({ value, onChange }: ColorPickerProps) => {
  // 무채색에서는 hex 만으로 색조를 알 수 없으므로 마지막 조작값을 따로 기억한다
  const [lastHsv, setLastHsv] = useState<Hsv>(() => hexToHsv(value));
  const [draft, setDraft] = useState<string | null>(null);
  const hsv = hsvToHex(lastHsv) === value ? lastHsv : hexToHsv(value);

  const update = (next: Hsv) => {
    setLastHsv(next);
    setDraft(null);
    onChange(hsvToHex(next));
  };

  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    update({
      h: hsv.h,
      s: clamp((e.clientX - box.left) / box.width),
      v: 1 - clamp((e.clientY - box.top) / box.height),
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    update({ h: hsv.h, s: clamp(hsv.s + move[0]), v: clamp(hsv.v + move[1]) });
  };

  return (
    <div className="space-y-3">
      <div
        role="slider"
        tabIndex={0}
        aria-label="진하기와 밝기 (방향키로 조절)"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.v * 100)}
        aria-valuetext={`진하기 ${Math.round(hsv.s * 100)}%, 밝기 ${Math.round(hsv.v * 100)}%`}
        onKeyDown={handleKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e);
        }}
        style={{
          backgroundImage: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))`,
        }}
        className="relative h-44 cursor-crosshair touch-none rounded-lg border border-gray-200 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
      >
        <span
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: value }}
          className="pointer-events-none absolute size-5 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.5)]"
        />
      </div>

      <input
        type="range"
        aria-label="색조"
        min={0}
        max={359}
        value={Math.round(hsv.h) % 360}
        onChange={(e) => update({ ...hsv, h: Number(e.target.value) })}
        style={{ backgroundImage: HUE_GRADIENT }}
        className="block h-4 w-full cursor-pointer appearance-none rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-transparent [&::-moz-range-thumb]:shadow-[0_0_0_1px_rgb(0_0_0/0.5)] [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_rgb(0_0_0/0.5)]"
      />

      <Input
        aria-label="색상 코드"
        className="font-mono uppercase"
        maxLength={7}
        spellCheck={false}
        autoComplete="off"
        aria-invalid={draft !== null && parseHex(draft) === null}
        value={draft ?? value}
        onChange={(e) => {
          setDraft(e.target.value);
          const hex = parseHex(e.target.value);
          if (hex) onChange(hex);
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  );
};

export default ColorPicker;
