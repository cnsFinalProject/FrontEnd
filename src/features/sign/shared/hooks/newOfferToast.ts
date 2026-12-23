// 서명 단계를 보는 도중 합의안이 바뀌거나 상대가 합의를 푼 것을 알리는 토스트, 주인 진성민
// 요청 중에 바뀌었으면 SignRoute 는 요청이 끝날 때까지 기다리고 useSafetyFlow 가 먼저 알린다(멈추기나 취소가 되지 않았으면 그 말이 앞).
// 바로 뒤에 SignRoute 가 같은 일을 알리려 하므로, 이미 떠 있으면 덮거나 다시 띄우지 않는다.

import { toast, useToastStore } from '@/ui/toast';

const NEW_OFFER = '그사이 내용이 바뀌었어요';
const NEW_OFFER_SUB = '조건을 다시 확인해 주세요';
/** 되지 않은 요청의 첫 줄과, 합의안이 바뀐 때의 둘째 줄 */
const UNDONE = {
  stop: ['아직 멈추지 않았어요', `${NEW_OFFER}. 다시 확인해 주세요`],
  quit: ['약속을 취소하지 못했어요', NEW_OFFER],
} as const;

const reopenedBy = (peerCall: string) => `${peerCall}님이 합의를 풀었어요`;
const undoneShown = () => Object.values(UNDONE).some(([message]) => message === useToastStore.getState().current?.message);

/** 합의안이 새로 바뀜. undone = 그래서 되지 않은 요청(a1 「멈추기」, a2 「약속 취소」) */
export function toastNewOffer(undone?: keyof typeof UNDONE): void {
  if (undone) return toast(UNDONE[undone][0], { sub: UNDONE[undone][1] });
  const current = useToastStore.getState().current;
  if (undoneShown() || (current?.message === NEW_OFFER && current.sub === NEW_OFFER_SUB)) return;
  toast(NEW_OFFER, { sub: NEW_OFFER_SUB });
}

/** 상대가 합의를 풂. 다음 화면은 협상 */
export function toastReopened(peerCall: string, undone?: keyof typeof UNDONE): void {
  if (undone) return toast(UNDONE[undone][0], { sub: reopenedBy(peerCall) });
  if (!undoneShown()) toast(reopenedBy(peerCall), { sub: '조건을 다시 정한 뒤 서명해요' });
}
