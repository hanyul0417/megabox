import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface MenuTreeState {
  /** 펼쳐진 업무·폴더의 키 */
  openKeys: string[];
  toggle: (key: string) => void;
  /** 지정한 키를 모두 펼친다 (이미 펼쳐져 있으면 그대로) */
  reveal: (keys: string[]) => void;
}

/** 사이드바 폴더의 펼침 상태 — 새로고침 후에도 유지된다 */
export const useMenuTreeStore = create<MenuTreeState>()(
  persist(
    (set) => ({
      openKeys: ['cs', 'cs/approvals'],
      toggle: (key) =>
        set(({ openKeys }) => ({
          openKeys: openKeys.includes(key) ? openKeys.filter((k) => k !== key) : [...openKeys, key],
        })),
      reveal: (keys) =>
        set((state) => {
          const missing = keys.filter((key) => !state.openKeys.includes(key));
          return missing.length > 0 ? { openKeys: [...state.openKeys, ...missing] } : state;
        }),
    }),
    { name: 'admin-menu-tree', partialize: ({ openKeys }) => ({ openKeys }) },
  ),
);
