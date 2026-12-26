import type {
  CreateReceiptsRequestDTO,
  ProductDTO,
  ReceiptDTO,
  SaleDTO,
  SaveProductRequestDTO,
  SaveStockItemRequestDTO,
  StockItemDTO,
  StockSheetDTO,
  UpdateReceiptRequestDTO,
  UpdateStockMonthRequestDTO,
  UploadProductsResponseDTO,
  UploadSalesResponseDTO,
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
