// 도우미 a1 「요청안을 만들지 못했어요」를 이미 본 실행(run) 번호, 주인 탁유진(15번 F5d)
// 같은 실행으로는 한 번만 알린다(총괄 결정). 탭을 나갔다 오거나 화면이 새로 만들어져도 남게 앱 메모리에 둔다.
// 실행 번호 하나만 기억하고 저장소와 기록(console)에는 쓰지 않는다. 앱을 끄면 사라진다.

import { create } from 'zustand';

type HelperSeen = { failedRunId: string | null; see: (runId: string) => void; reset: () => void };

export const useHelperSeen = create<HelperSeen>()((set) => ({
  failedRunId: null,
  see: (runId) => set({ failedRunId: runId }),
  reset: () => set({ failedRunId: null }),
}));
