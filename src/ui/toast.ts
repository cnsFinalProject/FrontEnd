// 토스트 열기: toast('거절을 보냈어요', { sub: '하린님은 2월 27일까지 고쳐서 다시 보낼 수 있어요' }), 주인 진성민
// 한 번에 하나만 보인다(새 토스트가 앞 것을 바꾼다). 그리는 곳은 app/_layout.tsx 의 ToastHost.

import { create } from 'zustand';

import { toastDuration } from './toastTiming';

export type ToastAction = { label: string; onPress: () => void };

export type ToastOptions = {
  /** 둘째 줄 */
  sub?: string;
  /** 오른쪽 노랑 글자 버튼. 예: 「PDF 보기」 */
  action?: ToastAction;
  /** 되돌리기. 주면 action 자리에 「되돌리기」 */
  undo?: () => void;
};

export type ToastItem = { id: number; message: string; sub?: string; action?: ToastAction; duration: number };

type ToastState = { current: ToastItem | null; show: (item: ToastItem) => void; hide: (id: number) => void };

export const useToastStore = create<ToastState>((set) => ({
  current: null,
  show: (item) => set({ current: item }),
  hide: (id) => set((state) => (state.current?.id === id ? { current: null } : state)),
}));

let nextId = 1;

export function toast(message: string, options: ToastOptions = {}): void {
  const action = options.undo ? { label: '되돌리기', onPress: options.undo } : options.action;
  useToastStore.getState().show({ id: nextId++, message, sub: options.sub, action, duration: toastDuration({ hasAction: Boolean(action) }) });
}
