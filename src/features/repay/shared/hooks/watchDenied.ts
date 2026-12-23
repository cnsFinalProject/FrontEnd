// 「PDF 저장」, 차용증 「보기 ›」로 주소를 여는 동안 약속 전체를 볼 수 없게 됐는지 지켜보기, 주인 탁유진(13번, PR #83 코드래빗)
// 영수증(useReceiptPdf)과 끝난 약속(done/shared/hooks 의 useClosedPdf, useSignedPdf)이 같이 쓴다.
// 문서 하나를 다시 읽는 사이에 화면의 다른 읽기(약속, 회차, 문서 목록, 화면의 문서들)가 볼 수 없음으로 끝나면 화면은 a2 로 바뀐다. 그때 준비한 창에 주소를 열면 안 된다.
// 화면 상태가 아니라 읽기 캐시를 바로 본다: 약속, 회차가 거부되면 DoneRoute 가 이 화면을 없애 상태를 받을 수 없고, 두 읽기가 거의 같이 끝나면 그리기가 늦다.
// 한 번 거부되면 그 뒤 다른 오류로 끝나도 새로 읽어 성공할 때까지 거부다(useSeenRead 와 같음). 그냥 화면을 떠난 것은 거부가 아니다.

import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query';

import { contractKeys } from '@/api/contract';
import { documentKeys } from '@/api/document';
import { cannotSeeError, contractCannotSeeError } from '@/domain/cannotSee';

export type DeniedWatch = { denied: () => boolean; stop: () => void };

/** 누른 때부터 지켜본다. docKeys: 화면이 그리는 문서들의 읽기 열쇠. denied: 지금 약속 전체가 거부됐는지. 다 끝나면 stop 을 부른다 */
export function watchDenied(client: QueryClient, contractId: number, docKeys: readonly QueryKey[]): DeniedWatch {
  // 문서는 그 문서만 없는 것(DOCUMENT_NOT_FOUND)을 약속 전체 거부로 보지 않는다
  const rules = new Map<string, (error: unknown) => boolean>([
    ...[contractKeys.detail(contractId), contractKeys.installments(contractId), documentKeys.list(contractId)].map((key) => [hashKey(key), cannotSeeError] as const),
    ...docKeys.map((key) => [hashKey(key), contractCannotSeeError] as const),
  ]);
  const cache = client.getQueryCache();
  const refused = new Set<string>();
  const look = (hash: string) => {
    const state = cache.get(hash)?.state;
    if (rules.get(hash)?.(state?.error)) refused.add(hash);
    else if (state?.status === 'success') refused.delete(hash);
  };
  for (const hash of rules.keys()) look(hash);
  const stop = cache.subscribe((event) => {
    if (event.type === 'updated') look(event.query.queryHash);
  });
  return { denied: () => refused.size > 0, stop };
}
