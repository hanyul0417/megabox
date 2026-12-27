/** 입력 중인 번호에 하이픈을 넣는다. 휴대폰 번호가 아니면 적은 그대로 둔다 */
export const formatPhone = (text: string): string => {
  const digits = text.replace(/\D/g, '');
  if (!digits.startsWith('01') || digits.length > 11) return text;
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, -4)}-${digits.slice(-4)}`;
};

/** 손님도 볼 수 있는 화면이라 목록에서는 가운데 글자를 가린다. '홍길동' → '홍*동' */
export const maskName = (name: string): string =>
  name.length <= 1
    ? name
    : name.length === 2
      ? `${name[0]}*`
      : `${name[0]}${'*'.repeat(name.length - 2)}${name.slice(-1)}`;

/** '2026-12-27' → '12.27' */
export const formatShortDate = (value: string) =>
  `${Number(value.slice(5, 7))}.${Number(value.slice(8, 10))}`;

/** '2026-12-27T14:05:00' → '2026.12.27 14:05' */
export const formatDateTime = (value: string) =>
  `${value.slice(0, 10).replaceAll('-', '.')} ${value.slice(11, 16)}`.trim();
