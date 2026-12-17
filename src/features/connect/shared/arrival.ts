// 연결 화면의 도착 띠 규칙(순수 함수), F2a(띄운 쪽), F2d(찍은 쪽)가 같이 쓴다. 주인 진성민
// 상대가 한 일로 서버 구역이 앞으로 가면 지금 구역을 둔 채 하단 고정 영역에 띠를 띄우고, 띠를 누르거나 3초 뒤 넘긴다.
// 구역 이름과 「어느 이동에 띠를 띄울지」는 화면마다 달라서 between 함수로 받는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/** 도착 띠를 보여 주는 시간. 띠를 누르거나 이 시간이 지나면 다음 구역으로 넘긴다 */
export const ARRIVAL_MS = 3_000;

/** 화면에 보이는 구역(shown), 띄운 도착 띠(arrival), 마지막으로 본 서버 구역(seen) */
export type SectionView<S extends string, A extends string> = {
  shown: S | null;
  arrival: { kind: A; at: number } | null;
  seen: S | null;
};

/** 아직 아무 구역도 그리지 않은 상태 */
export function emptyView<S extends string, A extends string>(): SectionView<S, A> {
  return { shown: null, arrival: null, seen: null };
}

/**
 * 서버 구역(next)이 바뀌었을 때 다음 화면 상태. 처음이면 바로 그 구역(새로고침하면 띠 없이 지금 구역).
 * between(shown, next) 가 띠 종류를 주면(상대가 한 일로 앞 구역에 감) 지금 구역을 둔 채 띠를 띄우고(이미 띠가 있으면 그 시각 그대로),
 * null 이면 바로 넘긴다
 */
export function followArrival<S extends string, A extends string>(
  view: SectionView<S, A>,
  next: S,
  now: number,
  between: (shown: S, next: S) => A | null,
): SectionView<S, A> {
  if (view.shown === null || next === view.shown) return { shown: next, arrival: null, seen: next };
  const kind = between(view.shown, next);
  if (kind) return { shown: view.shown, arrival: view.arrival ?? { kind, at: now }, seen: next };
  return { shown: next, arrival: null, seen: next };
}

/** 띠를 누르거나 ARRIVAL_MS 가 지나면 마지막 서버 구역으로 넘긴다 */
export function advanceSection<S extends string, A extends string>(view: SectionView<S, A>): SectionView<S, A> {
  return { shown: view.seen ?? view.shown, arrival: null, seen: view.seen };
}

/** 띠가 떠 있고 ARRIVAL_MS 가 지났는지 */
export function arrivalDue(view: SectionView<string, string>, now: number): boolean {
  return view.arrival !== null && now - view.arrival.at >= ARRIVAL_MS;
}
