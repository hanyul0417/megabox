/** 재고 수량은 소수 3자리, 단가는 2자리까지 저장된다 */
export const QUANTITY_DECIMALS = 3;
export const PRICE_DECIMALS = 2;

export const formatNumber = (value: number) =>
  value.toLocaleString('ko-KR', { maximumFractionDigits: QUANTITY_DECIMALS });

/** 입력 중인 글자에서 쉼표를 빼고, 숫자로 이어질 수 없으면 null */
export const cleanNumberText = (text: string, decimals: number): string | null => {
  const cleaned = text.replace(/[,\s]/g, '');
  const pattern = decimals > 0 ? new RegExp(`^\\d{0,8}(\\.\\d{0,${decimals}})?$`) : /^\d{0,8}$/;
  return pattern.test(cleaned) ? cleaned : null;
};

/** 비어 있거나 숫자가 아니면 null */
export const parseNumberText = (text: string): number | null => {
  const value = Number(text);
  return text.trim() === '' || !Number.isFinite(value) ? null : value;
};
