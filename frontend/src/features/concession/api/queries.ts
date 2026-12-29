import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  createReceipts,
  deleteOrder,
  deleteProduct,
  deleteReceipt,
  deleteStockItem,
  deleteVendor,
  downloadProductTemplate,
  downloadSalesTemplate,
  downloadStockTemplate,
  exportStock,
  getOrders,
  getPendingOrders,
  getProducts,
  getReceipts,
  getRecommendations,
  getSales,
  getStockItems,
  getStockSheet,
  getVendors,
  receiveOrderLines,
  saveOrder,
  saveProduct,
  saveStockItem,
  saveVendor,
  setOrderLineStatus,
  setSale,
  updateReceipt,
  updateStockMonth,
  uploadProducts,
  uploadSales,
  uploadStock,
} from './service';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';
import { downloadBlob } from '@/shared/lib/file';

export const useVendorsQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.concession.vendors(), queryFn: getVendors });

export const useOrdersQuery = (month: string) =>
  useQuery({ queryKey: QUERY_KEYS.concession.orders(month), queryFn: () => getOrders(month) });

export const usePendingOrdersQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.concession.pendingOrders(), queryFn: getPendingOrders });

export const useRecommendationsQuery = () =>
  useQuery({
    queryKey: QUERY_KEYS.concession.recommendations(),
    queryFn: getRecommendations,
  });

export const useStockItemsQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.concession.items(), queryFn: getStockItems });

export const useStockSheetQuery = (month: string) =>
  useQuery({
    queryKey: QUERY_KEYS.concession.stock(month),
    queryFn: () => getStockSheet(month),
  });

export const useReceiptsQuery = (month: string) =>
  useQuery({
    queryKey: QUERY_KEYS.concession.receipts(month),
    queryFn: () => getReceipts(month),
  });

export const useProductsQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.concession.products(), queryFn: getProducts });

export const useSalesQuery = (month: string) =>
  useQuery({ queryKey: QUERY_KEYS.concession.sales(month), queryFn: () => getSales(month) });

/** 입고·판매·상품이 모두 재고 계산에 쓰이므로 무엇을 바꾸든 매점 데이터를 함께 갱신한다 */
const useConcessionMutation = <TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  getMessage?: (data: TData) => string,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      if (getMessage) toast.success(getMessage(data));
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    // 실패해도 갱신한다 — 다른 관리자가 먼저 바꾼 내용이 바로 보인다
    onSettled: () => qc.invalidateQueries({ queryKey: QUERY_KEYS.concession.base }),
  });
};

export const useSaveVendorMutation = () =>
  useConcessionMutation(saveVendor, () => '업체를 저장했습니다.');

export const useDeleteVendorMutation = () =>
  useConcessionMutation(deleteVendor, () => '업체를 삭제했습니다.');

export const useSaveOrderMutation = () =>
  useConcessionMutation(saveOrder, () => '발주를 저장했습니다.');

export const useDeleteOrderMutation = () =>
  useConcessionMutation(deleteOrder, () => '발주를 삭제했습니다.');

export const useReceiveOrderLinesMutation = () =>
  useConcessionMutation(receiveOrderLines, () => '입고 처리했습니다.');

export const useSetOrderLineStatusMutation = () =>
  useConcessionMutation(setOrderLineStatus, () => '입고 상태를 바꿨습니다.');

export const useUploadStockMutation = () =>
  useConcessionMutation(
    uploadStock,
    ({ created, updated }) => `품목 ${created}개를 추가하고 ${updated}개를 수정했습니다.`,
  );

export const useSaveStockItemMutation = () =>
  useConcessionMutation(saveStockItem, () => '재고 품목을 저장했습니다.');

export const useDeleteStockItemMutation = () =>
  useConcessionMutation(deleteStockItem, () => '재고 품목을 삭제했습니다.');

// 표에서 칸마다 저장되므로 성공 알림은 띄우지 않는다
export const useUpdateStockMonthMutation = () => useConcessionMutation(updateStockMonth);
export const useSetSaleMutation = () => useConcessionMutation(setSale);

export const useCreateReceiptsMutation = () =>
  useConcessionMutation(createReceipts, () => '입고를 등록했습니다.');

export const useUpdateReceiptMutation = () =>
  useConcessionMutation(updateReceipt, () => '입고 내역을 수정했습니다.');

export const useDeleteReceiptMutation = () =>
  useConcessionMutation(deleteReceipt, () => '입고 내역을 삭제했습니다.');

export const useSaveProductMutation = () =>
  useConcessionMutation(saveProduct, () => '상품을 저장했습니다.');

export const useDeleteProductMutation = () =>
  useConcessionMutation(deleteProduct, () => '상품을 삭제했습니다.');

export const useUploadProductsMutation = () =>
  useConcessionMutation(
    uploadProducts,
    ({ created, updated }) => `상품 ${created}개를 추가하고 메뉴명 ${updated}개를 바꿨습니다.`,
  );

export const useUploadSalesMutation = () =>
  useConcessionMutation(
    uploadSales,
    ({ updated }) => `상품 ${updated}개의 판매수량을 저장했습니다.`,
  );

export const useDownloadProductTemplateMutation = () =>
  useMutation({
    mutationFn: downloadProductTemplate,
    onSuccess: (blob) => downloadBlob(blob, '상품 등록 양식.xlsx'),
    onError: () => toast.error('양식을 내려받지 못했습니다.'),
  });

export const useDownloadSalesTemplateMutation = () =>
  useMutation({
    mutationFn: downloadSalesTemplate,
    onSuccess: (blob, month) => downloadBlob(blob, `판매수량 ${month}.xlsx`),
    onError: () => toast.error('양식을 내려받지 못했습니다.'),
  });

export const useDownloadStockTemplateMutation = () =>
  useMutation({
    mutationFn: downloadStockTemplate,
    onSuccess: (blob, month) => downloadBlob(blob, `재고 등록 양식 ${month}.xlsx`),
    onError: () => toast.error('양식을 내려받지 못했습니다.'),
  });

export const useExportStockMutation = () =>
  useMutation({
    mutationFn: exportStock,
    onSuccess: (blob, month) => downloadBlob(blob, `매점 재고 ${month}.xlsx`),
    onError: () => toast.error('내보내지 못했습니다.'),
  });
