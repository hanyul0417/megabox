import { create } from 'zustand';

interface SkipState {
  /** 정보 입력을 미룬 사용자. 앱을 다시 열면 또 안내한다 */
  skippedUserId: number | null;
  skip: (userId: number) => void;
}

export const useSkipStore = create<SkipState>()((set) => ({
  skippedUserId: null,
  skip: (skippedUserId) => set({ skippedUserId }),
}));
