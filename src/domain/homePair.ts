// 홈(F1e, F1f) 목록과 요약을 한 짝으로 바꿀 때의 규칙, 주인 탁유진
// 계약 카드(API-CTR-01)와 금액 요약(API-TR-01)은 따로 오지만 화면에는 한 짝으로만 그린다.
// 한쪽만 새로 오면 새 카드 옆에 옛 잔액이 붙거나, 새 상환 중 카드에 요약 줄이 없어 막대가 빈다(PR #23 리뷰).
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

/** 조회 하나에서 짝 고르기에 쓰는 값(TanStack Query 결과의 일부) */
export type QuerySnapshot<T> = {
  data: T | undefined;
  /** 「완납 포함」을 바꾸는 동안 앞 조건의 결과를 잠깐 보여 주는 중 */
  isPlaceholderData: boolean;
  isFetching: boolean;
  isError: boolean;
};

export type HomePair<L, S> = { list: L; summary: S; includeCompleted: boolean };

/**
 * 두 조회가 지금 조건(includeCompleted)으로 둘 다 성공하고 둘 다 끝났으면 그 짝, 아니면 null(앞 짝을 그대로 둔다).
 * - 한쪽이 아직 읽는 중: 다른 쪽만 새 값일 수 있어 기다린다
 * - 한쪽이 실패: 실패한 쪽에는 옛 값이 남아 있어(isError 인데 data 있음) 짝을 바꾸지 않는다
 * - 앞 조건의 값을 잠깐 보여 주는 중(placeholder): 지금 조건의 값이 아니다
 */
export function settledPair<L, S>(list: QuerySnapshot<L>, summary: QuerySnapshot<S>, includeCompleted: boolean): HomePair<L, S> | null {
  const both = [list, summary];
  if (list.data === undefined || summary.data === undefined) return null;
  if (both.some((query) => query.isPlaceholderData || query.isFetching || query.isError)) return null;
  return { list: list.data, summary: summary.data, includeCompleted };
}

/**
 * 「완납 포함」을 바꿨는데 새 조건의 조회가 실패로 끝났는지. 화면은 앞 짝(앞 조건)을 그대로 보여 주므로,
 * 스위치를 앞 조건으로 되돌리고 알린다(스위치와 보이는 목록이 어긋나지 않게).
 */
export function includeChangeFailed(
  shownInclude: boolean | null,
  wantedInclude: boolean,
  list: Pick<QuerySnapshot<unknown>, 'isFetching' | 'isError'>,
  summary: Pick<QuerySnapshot<unknown>, 'isFetching' | 'isError'>,
): boolean {
  if (shownInclude === null || shownInclude === wantedInclude) return false;
  if (list.isFetching || summary.isFetching) return false;
  return list.isError || summary.isError;
}
