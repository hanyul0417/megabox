import { formatNumber, parseNumberText } from './number';

/** 박스 단위로 입력하는 한 줄 (입력 중인 글자 그대로 보관) */
export interface BoxLine {
  key: number;
  name: string;
  unit: string;
  /** 박스 수 */
  quantity: string;
  /** 박스당 수량 */
  packSize: string;
  /** 박스 단가 */
  price: string;
}

export type BoxLineEdit = Partial<Pick<BoxLine, 'quantity' | 'packSize' | 'price'>>;

export const toText = (value: number | null | undefined) => (value == null ? '' : String(value));

/** 입력값을 숫자로 바꾸고 낱개 수량, 개당 단가, 금액을 계산한다 */
export const calculateBoxLine = (line: BoxLine) => {
  const quantity = parseNumberText(line.quantity) ?? 0;
  const packSize = parseNumberText(line.packSize) ?? 0;
  const price = parseNumberText(line.price);
  return {
    quantity,
    packSize,
    price,
    // 0.1 × 3 같은 소수 오차를 없앤다
    units: Number((quantity * packSize).toFixed(3)),
    piecePrice: price === null || packSize === 0 ? null : price / packSize,
    amount: Math.round(quantity * (price ?? 0)),
  };
};

/** 예: '2박스 (1,000EA)'. 박스당 1개면 '2EA' */
export const formatBoxes = (quantity: number, packSize: number, unit: string) =>
  packSize === 1
    ? `${formatNumber(quantity)}${unit}`
    : `${formatNumber(quantity)}박스 (${formatNumber(Number((quantity * packSize).toFixed(3)))}${unit})`;
