// 기억한 답 지우기(F5c s3 「지우기」): 바로 목록에서 숨기고 토스트 「기억한 답을 지웠어요」 + 「되돌리기」를 띄운 뒤,
// 토스트가 사라질 때(4초) 서버에 지우기(API-AI-11)를 보낸다. 되살리는 API 가 없어서 되돌리기는 보내기 전에만 된다(src/api/MISSING.md).
// 화면을 떠나면 기다리던 지우기를 바로 보내고, 눌러도 소용없는 「되돌리기」 토스트를 닫는다. 실패하면 다시 보이고 토스트로 알린다. 주인 탁유진

import { useCallback, useEffect, useRef, useState } from 'react';

import { useDeleteAssistantMemory } from '@/api/assistant';
import { toast, useToastStore } from '@/ui/toast';
import { toastDuration } from '@/ui/toastTiming';

export function useMemoryDelete() {
  const { mutate } = useDeleteAssistantMemory();
  const [hidden, setHidden] = useState<readonly number[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  /** 마지막으로 띄운 「되돌리기」 토스트 */
  const undoToast = useRef<number | null>(null);

  // 끝나면 목록을 다시 읽는다(useDeleteAssistantMemory). 화면을 떠난 뒤의 실패는 알리지 않는다(다시 들어오면 목록에 남아 있다)
  const send = useCallback(
    (memoryId: number) => {
      mutate(memoryId, {
        onError: () => {
          setHidden((ids) => ids.filter((id) => id !== memoryId));
          // 피그마에 없는 임시 문구(src/api/MISSING.md)
          toast('기억한 답을 지우지 못했어요', { sub: '잠시 뒤 다시 지워 주세요' });
        },
      });
    },
    [mutate],
  );

  const restore = useCallback((memoryId: number) => {
    const timer = timers.current.get(memoryId);
    if (timer === undefined) return;
    clearTimeout(timer);
    timers.current.delete(memoryId);
    setHidden((ids) => ids.filter((id) => id !== memoryId));
  }, []);

  const hide = useCallback(
    (memoryId: number) => {
      if (timers.current.has(memoryId)) return;
      setHidden((ids) => [...ids, memoryId]);
      const timer = setTimeout(() => {
        timers.current.delete(memoryId);
        send(memoryId);
      }, toastDuration({ hasAction: true }));
      timers.current.set(memoryId, timer);
      toast('기억한 답을 지웠어요', { undo: () => restore(memoryId) });
      undoToast.current = useToastStore.getState().current?.id ?? null;
    },
    [restore, send],
  );

  // 떠날 때 기다리던 지우기를 바로 보내고 되돌리기 토스트를 닫는다(hide 는 그 토스트가 아직 떠 있을 때만 닫음)
  useEffect(() => {
    const pending = timers.current;
    return () => {
      if (pending.size > 0 && undoToast.current !== null) useToastStore.getState().hide(undoToast.current);
      for (const [memoryId, timer] of pending) {
        clearTimeout(timer);
        send(memoryId);
      }
      pending.clear();
    };
  }, [send]);

  return { hidden, hide };
}
