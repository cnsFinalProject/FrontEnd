// 서명 단계를 보는 도중 합의안이 바뀐 것을 알리는 토스트, 주인 진성민
// SignRoute(다시 읽은 상세의 합의안이 달라짐)와 useSafetyFlow(옛 합의안에 보낸 요청이 실패함)가 같은 일로 거의 동시에 부를 수 있어,
// 이미 떠 있으면 다시 띄우지 않는다. 글은 이미 쓰는 두 문장(서명 단계 INVALID_STATE, 협상 화면의 새 제안)을 이었다.

import { toast, useToastStore } from '@/ui/toast';

const MESSAGE = '그사이 내용이 바뀌었어요';
const SUB = '조건을 다시 확인해 주세요';

export function toastNewOffer(): void {
  const current = useToastStore.getState().current;
  if (current?.message === MESSAGE && current.sub === SUB) return;
  toast(MESSAGE, { sub: SUB });
}
