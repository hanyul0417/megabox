export interface StockItemDTO {
  id: number;
  name: string;
  unit: string;
  last_price: number | null;
}

export type SaveStockItemRequestDTO = Pick<StockItemDTO, 'name' | 'unit'>;

/** *_auto 는 자동 계산값, *_input 은 직접 입력한 값(없으면 null) */
export interface StockRowDTO {
  item_id: number;
  name: string;
  unit: string;
  opening: number;
  opening_auto: number;
  opening_input: number | null;
  received: number;
  sold: number;
  waste: number;
  /** 전월재고 + 입고 − 판매 − 폐기 */
  expected: number;
  actual_input: number | null;
  /** 실재고 − 계산재고. 실재고를 입력하지 않았으면 null */
  difference: number | null;
  unit_price: number | null;
  unit_price_auto: number | null;
  unit_price_input: number | null;
  received_amount: number;
  stock_amount: number;
}

export interface StockSheetDTO {
  rows: StockRowDTO[];
  /** 팔렸지만 구성이 없어 재고에서 차감하지 못한 상품 */
  unlinked_products: string[];
}

/** 보낸 항목만 저장된다. null 은 자동 계산값으로 되돌린다는 뜻 */
export interface UpdateStockMonthRequestDTO {
  opening_quantity?: number | null;
  waste_quantity?: number | null;
  actual_quantity?: number | null;
  unit_price?: number | null;
}

export interface ReceiptDTO {
  id: number;
  item_id: number;
  item_name: string;
  unit: string;
  received_date: string;
  quantity: number;
  unit_price: number;
  amount: number;
}

export interface CreateReceiptsRequestDTO {
  received_date: string;
  lines: { item_id: number; quantity: number; unit_price: number }[];
}

export interface UpdateReceiptRequestDTO {
  received_date: string;
  quantity: number;
  unit_price: number;
}

export interface ProductDTO {
  id: number;
  code: string;
  name: string;
  /** 1개를 팔 때 차감되는 재고 */
  components: { item_id: number; name: string; unit: string; quantity: number }[];
}

export interface SaveProductRequestDTO {
  code: string;
  name: string;
  components: { item_id: number; quantity: number }[];
  /** true 면 지난달 기록까지 새 구성으로 다시 계산, false 면 이번 달부터 적용 */
  apply_to_past: boolean;
}

export interface UploadProductsResponseDTO {
  created: number;
  updated: number;
}

export interface SaleDTO {
  product_id: number;
  code: string;
  name: string;
  quantity: number;
  has_recipe: boolean;
}

export interface UploadSalesResponseDTO {
  updated: number;
  unknown_codes: string[];
}
