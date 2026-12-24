// 도우미에서 이미 본 것의 번호, 주인 탁유진(15번 F5d, 17번 7l)
//   failedRunId  a1 「요청안을 만들지 못했어요」를 본 실행(run). 같은 실행으로는 한 번만 알린다(총괄 결정)
//   endedBatchId 7l 에서 「도우미에서 다시 짜기」를 누른 묶음. 다시 7l 로 돌아가지 않고 약속 고르기(b7)를 보인다
// 탭을 나갔다 오거나 화면이 새로 만들어져도 남게 앱 메모리에 둔다.
// 번호만 기억하고 저장소와 기록(console)에는 쓰지 않는다. 앱을 끄면 사라진다.

import { create } from 'zustand';

type HelperSeen = {
  failedRunId: string | null;
  endedBatchId: number | null;
  see: (runId: string) => void;
  seeEnded: (batchId: number) => void;
  reset: () => void;
};

export const useHelperSeen = create<HelperSeen>()((set) => ({
  failedRunId: null,
  endedBatchId: null,
  see: (runId) => set({ failedRunId: runId }),
  seeEnded: (batchId) => set({ endedBatchId: batchId }),
  reset: () => set({ failedRunId: null, endedBatchId: null }),
}));
