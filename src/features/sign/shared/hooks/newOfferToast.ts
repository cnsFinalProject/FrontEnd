// 서명 단계를 보는 도중 합의안이 바뀌거나 상대가 합의를 푼 것을 알리는 토스트, 주인 진성민
// 요청 중에 바뀌었으면 SignRoute 는 요청이 끝날 때까지 기다리고 useSafetyFlow 가 먼저 알린다(멈추기나 취소가 되지 않았으면 그 말이 앞).
// 바로 뒤에 SignRoute 가 같은 일을 알리려 하므로, 이미 떠 있으면 덮거나 다시 띄우지 않는다.

import { toast, useToastStore } from '@/ui/toast';

const NEW_OFFER = '그사이 내용이 바뀌었어요';
const NEW_OFFER_SUB = '조건을 다시 확인해 주세요';
/**
 * 되지 않았거나 결과를 모르는 요청의 첫 줄과, 합의안이 바뀐 때의 둘째 줄.
 * 그만두기(API-CTR-19)에는 합의안 번호가 없어, 응답을 못 받은 요청이 늦게 처리되면 새 합의도 끝날 수 있다. 그래서 취소하지 못했다고 말하지 않는다.
 * 멈추기(API-CTR-20)는 번호가 실려 있어 합의안이 바뀐 뒤에는 늦게 닿아도 거절되므로, 결과를 몰라도 멈추지 않은 것이 맞다
 */
const UNDONE = {
  stop: ['아직 멈추지 않았어요', `${NEW_OFFER}. 다시 확인해 주세요`],
  /** 새 합의안의 안전 확인을 다른 기기에서 이미 마친 뒤. 원문과 기다림 화면에는 「멈추기」가 없어 할 수 있는 일을 알린다 */
  stopPassed: ['아직 멈추지 않았어요', '멈추려면 약속을 취소해 주세요'],
  quit: ['약속을 취소하지 못했어요', NEW_OFFER],
  quitUnknown: ['응답을 받지 못했어요', NEW_OFFER],
} as const;
export type Undone = keyof typeof UNDONE;

const reopenedBy = (peerCall: string) => `${peerCall}님이 합의를 풀었어요`;
/** 이미 떠 있는지. 첫 줄이 같아도 둘째 줄이 다르면(「지금 상태를 다시 불러왔어요」) 다른 안내다 */
const isShown = (message: string, sub: string) => {
  const { current } = useToastStore.getState();
  return current?.message === message && current.sub === sub;
};

/** 합의안이 새로 바뀜. undone = 되지 않았거나 결과를 모르는 요청(a1 「멈추기」, a2 「약속 취소」) */
export function toastNewOffer(undone?: Undone): void {
  if (undone) return toast(UNDONE[undone][0], { sub: UNDONE[undone][1] });
  if (isShown(NEW_OFFER, NEW_OFFER_SUB) || Object.values(UNDONE).some(([message, sub]) => isShown(message, sub))) return;
  toast(NEW_OFFER, { sub: NEW_OFFER_SUB });
}

/** 합의가 풀림. 다음 화면은 협상. byMe = 이 기기가 보낸 다시 협상의 기록이 남아 있음(내가 푼 것일 수 있어 상대가 풀었다고 하지 않는다) */
export function toastReopened(peerCall: string, undone?: Undone, byMe = false): void {
  const reopened = byMe ? '지금 상태를 다시 불러왔어요' : reopenedBy(peerCall);
  if (undone) return toast(UNDONE[undone][0], { sub: reopened });
  if (!Object.values(UNDONE).some(([message]) => isShown(message, reopened))) toast(reopened, { sub: '조건을 다시 정한 뒤 서명해요' });
}
