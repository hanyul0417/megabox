import type { ShiftPresetDTO } from '../../api/dto';

type PresetPreviewProps = Pick<
  ShiftPresetDTO,
  'label' | 'start_time' | 'end_time' | 'border_color' | 'font_color'
>;

/** 스케줄을 작성할 때 보이는 버튼 모양 */
const PresetPreview = ({
  label,
  start_time,
  end_time,
  border_color,
  font_color,
}: PresetPreviewProps) => (
  <span
    className="inline-flex min-w-24 flex-col items-center rounded-lg border-2 px-3 py-1.5"
    style={{ borderColor: border_color, color: font_color }}
  >
    <span className="text-sm font-bold">{label}</span>
    <span className="text-xs tabular-nums">
      {start_time || '00:00'}~{end_time || '00:00'}
    </span>
  </span>
);

export default PresetPreview;
