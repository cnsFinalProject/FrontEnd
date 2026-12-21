// 기억한 답 지우기(F5c s3 「지우기」): 바로 목록에서 숨기고 토스트 「기억한 답을 지웠어요」 + 「되돌리기」를 띄운 뒤,
// 토스트가 사라질 때(4초) 서버에 지우기(API-AI-11)를 보낸다. 되살리는 API 가 없어서 되돌리기는 보내기 전에만 된다(src/api/MISSING.md).
// 요청마다 결과를 따로 본다(mutateAsync): 실패하면 다시 보이고 토스트로 알린다. 이미 지워진 답(MEMORY_NOT_FOUND)은 실패로 보지 않는다.
// 화면을 떠나면 기다리던 지우기를 바로 보내고, 눌러도 소용없는 「되돌리기」 토스트를 닫는다. 떠난 뒤의 실패도 토스트로 알린다(토스트는 앱 전체에 하나).
// 도우미를 끄면(cancelAll) 기다리던 지우기를 보내지 않는다(서버가 기억한 답을 다 지운다). 대기열 규칙은 memoryDeleteQueue. 주인 탁유진

import { useEffect, useRef, useState } from 'react';

import { useDeleteAssistantMemory } from '@/api/assistant';
import { toast, useToastStore } from '@/ui/toast';
import { toastDuration } from '@/ui/toastTiming';

import { createMemoryDeleteQueue } from './memoryDeleteQueue';

export function useMemoryDelete() {
  const { mutateAsync } = useDeleteAssistantMemory();
  const [hidden, setHidden] = useState<readonly number[]>([]);
  /** 마지막으로 띄운 「되돌리기」 토스트 */
  const undoToast = useRef<number | null>(null);

  // mutateAsync 는 이 훅이 살아 있는 동안 같은 함수다(TanStack Query MutationObserver.mutate). 요청마다 결과를 따로 받는다
  const [queue] = useState(() =>
    createMemoryDeleteQueue<ReturnType<typeof setTimeout>>({
      send: (memoryId) => mutateAsync(memoryId),
      hide: (memoryId) => setHidden((ids) => [...ids, memoryId]),
      show: (memoryId) => setHidden((ids) => ids.filter((id) => id !== memoryId)),
      // 피그마에 없는 임시 문구(src/api/MISSING.md)
      failed: () => toast('기억한 답을 지우지 못했어요', { sub: '잠시 뒤 다시 지워 주세요' }),
      delayMs: toastDuration({ hasAction: true }),
      setTimer: (run, ms) => setTimeout(run, ms),
      clearTimer: (handle) => clearTimeout(handle),
    }),
  );

  /** 기다리는 지우기가 있으면 「되돌리기」 토스트를 닫는다(그 토스트가 아직 떠 있을 때만 닫힘) */
  const closeUndo = () => {
    if (queue.pending() > 0 && undoToast.current !== null) useToastStore.getState().hide(undoToast.current);
  };

  const hide = (memoryId: number) => {
    if (!queue.hide(memoryId)) return;
    toast('기억한 답을 지웠어요', { undo: () => queue.restore(memoryId) });
    undoToast.current = useToastStore.getState().current?.id ?? null;
  };

  /** 도우미를 끈 뒤: 기다리던 지우기를 버리고 되돌리기 토스트를 닫는다 */
  const cancelAll = () => {
    closeUndo();
    queue.cancelAll();
  };

  // 떠날 때 기다리던 지우기를 바로 보내고 되돌리기 토스트를 닫는다
  useEffect(
    () => () => {
      if (queue.pending() > 0 && undoToast.current !== null) useToastStore.getState().hide(undoToast.current);
      queue.flush();
    },
    [queue],
  );

  return { hidden, hide, cancelAll };
}
