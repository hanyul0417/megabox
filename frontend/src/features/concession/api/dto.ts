export interface VendorDTO {
  id: number;
  name: string;
}

export interface StockItemDTO {
  id: number;
  vendor_id: number;
  vendor_name: string;
  name: string;
  unit: string;
  capacity: string | null;
  /** 박스당 수량 */
  pack_size: number;
  /** 최소 수량(낱개). null 이면 발주를 추천하지 않는다 */
  min_quantity: number | null;
  /** 최근 박스 단가 */
  last_price: number | null;
  /** 이 품목이 빠지는 상품과, 상품 1개를 팔 때 빠지는 수량 */
  products: { product_id: number; code: string; name: string; quantity: number }[];
}

export interface SaveStockItemRequestDTO {
  vendor_id: number;
  name: string;
  unit: string;
  capacity: string;
  pack_size: number;
  min_quantity: number | null;
  products: { product_id: number; quantity: number }[];
  /** true 면 지난달 기록까지 새 연결로 다시 계산, false 면 이번 달부터 적용 */
  apply_to_past: boolean;
}

export interface UploadStockResponseDTO {
  created: number;
  updated: number;
}

/** *_auto 는 자동 계산값, *_input 은 직접 입력한 값(없으면 null) */
export interface StockRowDTO {
  item_id: number;
  vendor_id: number;
  vendor_name: string;
  name: string;
  unit: string;
  capacity: string | null;
  pack_size: number;
  /** 연결된 상품 수 */
  product_count: number;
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
  /** 개당 단가 */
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

/** 박스 단위 입력. 재고에는 quantity × pack_size 만큼 들어간다 */
interface BoxAmountDTO {
  /** 박스 수 */
  quantity: number;
  /** 박스당 수량 */
  pack_size: number;
  /** 박스 단가 */
  unit_price: number;
}

export interface ReceiptDTO extends BoxAmountDTO {
  id: number;
  item_id: number;
  vendor_name: string;
  item_name: string;
  unit: string;
  received_date: string;
  amount: number;
  /** null 이면 발주 없이 직접 입고한 내역 */
  order_line_id: number | null;
}

export interface CreateReceiptsRequestDTO {
  received_date: string;
  lines: (BoxAmountDTO & { item_id: number })[];
}

export interface UpdateReceiptRequestDTO extends BoxAmountDTO {
  received_date: string;
}

export interface RecommendedItemDTO {
  item_id: number;
  vendor_id: number;
  vendor_name: string;
  name: string;
  unit: string;
  capacity: string | null;
  pack_size: number;
  stock: number;
  /** 발주했지만 아직 들어오지 않은 수량 */
  incoming: number;
  min_quantity: number;
  /** 최소 수량을 채우는 데 필요한 박스 수 */
  boxes: number;
}

export interface RecommendationsDTO {
  /** 최소 수량을 정한 품목 수 */
  configured: number;
  /** 이번 달 판매수량을 넣었는지 */
  has_sales: boolean;
  items: RecommendedItemDTO[];
}

/** waiting=입고 대기, later=추후 입고, missing=안 들어옴, done=입고 완료 */
export type OrderLineStatus = 'waiting' | 'later' | 'missing' | 'done';

export interface OrderLineDTO {
  id: number;
  item_id: number;
  item_name: string;
  unit: string;
  quantity: number;
  pack_size: number;
  unit_price: number | null;
  /** 들어온 박스 수 */
  received: number;
  /** 남은 박스 수 */
  remaining: number;
  status: OrderLineStatus;
  expected_date: string | null;
}

export interface OrderDTO {
  id: number;
  vendor_id: number;
  vendor_name: string;
  order_date: string;
  lines: OrderLineDTO[];
}

export interface SaveOrderRequestDTO {
  vendor_id: number;
  order_date: string;
  lines: { item_id: number; quantity: number; pack_size: number; unit_price: number | null }[];
}

export interface ReceiveOrderLinesRequestDTO {
  received_date: string;
  lines: (BoxAmountDTO & {
    line_id: number;
    /** 화면에서 본 남은 박스 수 — 그 사이 다른 관리자가 처리했으면 서버가 막는다 */
    remaining: number;
    /** 덜 들어왔을 때 나머지 처리 */
    rest: 'later' | 'missing' | null;
    expected_date: string | null;
  })[];
}

export interface OrderLineStatusRequestDTO {
  status: 'waiting' | 'later' | 'missing';
  expected_date?: string | null;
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
