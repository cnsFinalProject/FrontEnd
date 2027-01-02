// 기억한 답 지우기 대기열(F5c s3 「지우기」), 주인 탁유진(4.5.1, PR #61 리뷰). useMemoryDelete 가 쓴다.
// 「지우기」를 누르면 바로 숨기고, 기다린 뒤(되돌리기 토스트 4초) 서버에 지우기(API-AI-11)를 보낸다. 되돌리기는 보내기 전에만 된다.
// 요청마다 결과를 따로 본다: 앞 요청이 끝나기 전에 다음 답을 지워도 앞 요청의 실패를 놓치지 않는다(실패하면 다시 보이고 실패 알림).
// 서버가 MEMORY_NOT_FOUND(404)로 답하면 이미 지워진 것이라 실패로 보지 않는다(도우미를 끈 뒤 등).
// flush 는 기다리던 지우기를 바로 보낸다(화면을 떠날 때). cancelAll 은 보내지 않고 버린다(도우미를 껐을 때: 서버가 기억한 답을 다 지운다).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/** 이미 지워진 기억한 답(API-AI-10, 11 404) */
export const MEMORY_NOT_FOUND = 'MEMORY_NOT_FOUND';

export type MemoryDeleteDeps<Handle> = {
  /** 서버에 지우기를 보낸다. 거부되면 실패 */
  send: (memoryId: number) => Promise<unknown>;
  hide: (memoryId: number) => void;
  show: (memoryId: number) => void;
  /** 지우지 못했을 때 알림(토스트). 화면을 떠난 뒤에도 부른다 */
  failed: () => void;
  delayMs: number;
  setTimer: (run: () => void, ms: number) => Handle;
  clearTimer: (handle: Handle) => void;
};

/** 이미 지워진 답이라는 오류인지. 고치기 창(MemoryEditSheet)도 쓴다 */
export function isMemoryGone(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === MEMORY_NOT_FOUND;
}

export function createMemoryDeleteQueue<Handle>(deps: MemoryDeleteDeps<Handle>) {
  const timers = new Map<number, Handle>();

  const dispatch = (memoryId: number) => {
    deps.send(memoryId).then(undefined, (error: unknown) => {
      if (isMemoryGone(error)) return;
      deps.show(memoryId);
      deps.failed();
    });
  };

  return {
    /** 숨기고 기다린다. 이미 기다리는 답이면 false */
    hide(memoryId: number): boolean {
      if (timers.has(memoryId)) return false;
      deps.hide(memoryId);
      const timer = deps.setTimer(() => {
        timers.delete(memoryId);
        dispatch(memoryId);
      }, deps.delayMs);
      timers.set(memoryId, timer);
      return true;
    },
    /** 되돌리기: 보내기 전이면 다시 보인다 */
    restore(memoryId: number) {
      const timer = timers.get(memoryId);
      if (timer === undefined) return;
      deps.clearTimer(timer);
      timers.delete(memoryId);
      deps.show(memoryId);
    },
    /** 기다리던 지우기를 바로 보낸다 */
    flush() {
      for (const [memoryId, timer] of timers) {
        deps.clearTimer(timer);
        dispatch(memoryId);
      }
      timers.clear();
    },
    /** 기다리던 지우기를 보내지 않고 버린다. 숨긴 답은 다시 보인다(목록은 서버가 다시 준다) */
    cancelAll() {
      for (const [memoryId, timer] of timers) {
        deps.clearTimer(timer);
        deps.show(memoryId);
      }
      timers.clear();
    },
    /** 기다리는 지우기 수 */
    pending(): number {
      return timers.size;
    },
  };
}
