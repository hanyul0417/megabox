import type {
  CreateReceiptsRequestDTO,
  OrderDTO,
  OrderLineStatusRequestDTO,
  ProductDTO,
  ReceiptDTO,
  ReceiveOrderLinesRequestDTO,
  RecommendationsDTO,
  SaleDTO,
  SaveOrderRequestDTO,
  SaveProductRequestDTO,
  SaveStockItemRequestDTO,
  StockItemDTO,
  StockSheetDTO,
  UpdateReceiptRequestDTO,
  UpdateStockMonthRequestDTO,
  UploadProductsResponseDTO,
  UploadSalesResponseDTO,
  UploadStockResponseDTO,
  VendorDTO,
} from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/concession';
/** 기본 5초로는 큰 엑셀 처리가 끊길 수 있음 */
const EXCEL_TIMEOUT = 60_000;

// interceptors.ts 의 multipart 변환 로직 사용 (data 객체 → FormData)
const uploadExcel = <T>(url: string, file: File, params?: { month: string }) =>
  apiClient.post<T>({
    url,
    data: { file },
    params,
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: EXCEL_TIMEOUT,
  });

const downloadExcel = (url: string, params?: { month: string }) =>
  apiClient.get<Blob>({ url, params, responseType: 'blob', timeout: EXCEL_TIMEOUT });

// 업체
export const getVendors = () => apiClient.get<VendorDTO[]>({ url: `${BASE}/vendors` });

export const saveVendor = ({ id, name }: { id?: number; name: string }) =>
  id === undefined
    ? apiClient.post<void>({ url: `${BASE}/vendors`, data: { name } })
    : apiClient.put<void>({ url: `${BASE}/vendors/${id}`, data: { name } });

export const deleteVendor = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/vendors/${id}` });

// 발주 추천
export const getRecommendations = () =>
  apiClient.get<RecommendationsDTO>({ url: `${BASE}/orders/recommendations` });

// 재고
export const getStockItems = () => apiClient.get<StockItemDTO[]>({ url: `${BASE}/items` });

export const saveStockItem = ({ id, data }: { id?: number; data: SaveStockItemRequestDTO }) =>
  id === undefined
    ? apiClient.post<void>({ url: `${BASE}/items`, data })
    : apiClient.put<void>({ url: `${BASE}/items/${id}`, data });

export const deleteStockItem = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/items/${id}` });

export const getStockSheet = (month: string) =>
  apiClient.get<StockSheetDTO>({ url: `${BASE}/stock`, params: { month } });

export const updateStockMonth = ({
  month,
  itemId,
  data,
}: {
  month: string;
  itemId: number;
  data: UpdateStockMonthRequestDTO;
}) => apiClient.patch<void>({ url: `${BASE}/stock/${month}/${itemId}`, data });

export const uploadStock = ({ month, file }: { month: string; file: File }) =>
  uploadExcel<UploadStockResponseDTO>(`${BASE}/stock/upload`, file, { month });

export const downloadStockTemplate = (month: string) =>
  downloadExcel(`${BASE}/stock/template`, { month });

export const exportStock = (month: string) => downloadExcel(`${BASE}/stock/export`, { month });

// 발주
export const getOrders = (month: string) =>
  apiClient.get<OrderDTO[]>({ url: `${BASE}/orders`, params: { month } });

export const getPendingOrders = () => apiClient.get<OrderDTO[]>({ url: `${BASE}/orders/pending` });

export const saveOrder = ({ id, data }: { id?: number; data: SaveOrderRequestDTO }) =>
  id === undefined
    ? apiClient.post<void>({ url: `${BASE}/orders`, data })
    : apiClient.put<void>({ url: `${BASE}/orders/${id}`, data });

export const deleteOrder = (id: number) => apiClient.delete<void>({ url: `${BASE}/orders/${id}` });

export const receiveOrderLines = (data: ReceiveOrderLinesRequestDTO) =>
  apiClient.post<void>({ url: `${BASE}/order-lines/receive`, data });

export const setOrderLineStatus = ({ id, data }: { id: number; data: OrderLineStatusRequestDTO }) =>
  apiClient.put<void>({ url: `${BASE}/order-lines/${id}/status`, data });

// 입고
export const getReceipts = (month: string) =>
  apiClient.get<ReceiptDTO[]>({ url: `${BASE}/receipts`, params: { month } });

export const createReceipts = (data: CreateReceiptsRequestDTO) =>
  apiClient.post<void>({ url: `${BASE}/receipts`, data });

export const updateReceipt = ({ id, data }: { id: number; data: UpdateReceiptRequestDTO }) =>
  apiClient.put<void>({ url: `${BASE}/receipts/${id}`, data });

export const deleteReceipt = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/receipts/${id}` });

// 상품
export const getProducts = () => apiClient.get<ProductDTO[]>({ url: `${BASE}/products` });

export const saveProduct = ({ id, data }: { id?: number; data: SaveProductRequestDTO }) =>
  id === undefined
    ? apiClient.post<void>({ url: `${BASE}/products`, data })
    : apiClient.put<void>({ url: `${BASE}/products/${id}`, data });

export const deleteProduct = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/products/${id}` });

export const uploadProducts = (file: File) =>
  uploadExcel<UploadProductsResponseDTO>(`${BASE}/products/upload`, file);

export const downloadProductTemplate = () => downloadExcel(`${BASE}/products/template`);

// 판매
export const getSales = (month: string) =>
  apiClient.get<SaleDTO[]>({ url: `${BASE}/sales`, params: { month } });

export const setSale = ({
  month,
  productId,
  quantity,
}: {
  month: string;
  productId: number;
  quantity: number;
}) => apiClient.put<void>({ url: `${BASE}/sales/${month}/${productId}`, data: { quantity } });

export const uploadSales = ({ month, file }: { month: string; file: File }) =>
  uploadExcel<UploadSalesResponseDTO>(`${BASE}/sales/upload`, file, { month });

export const downloadSalesTemplate = (month: string) =>
  downloadExcel(`${BASE}/sales/template`, { month });
