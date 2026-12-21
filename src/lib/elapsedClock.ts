// 흐른 시간 재기(확인 토큰처럼 앱이 받은 뒤 몇 분 안에 써야 하는 값), 주인 탁유진
// 기기 시계(Date.now)만 쓰면 사용자가 시계를 뒤로 돌릴 때 흐른 시간이 짧게 나와 끝난 토큰을 보낸다(PR #52 코드레빗).
// 앱이 켜진 뒤 흐른 시간(performance.now)만 쓰면 기기가 잠든 동안 멈추는 플랫폼이 있어 역시 짧게 나온다.
// 그래서 둘 다 재고 긴 쪽을 쓴다. 길게 잘못 나오면(시계를 앞으로 돌림) 일찍 끝난 것으로 보고 다시 받게 할 뿐이라 안전한 쪽이다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/** 잰 때. mono 는 performance.now 가 없는 곳에서 null */
export type ClockStamp = { wall: number; mono: number | null };

type Clocks = { wall: () => number; mono: (() => number) | null };

const realClocks = (): Clocks => {
  const perf = (globalThis as { performance?: { now?: () => number } }).performance;
  return { wall: () => Date.now(), mono: typeof perf?.now === 'function' ? () => perf.now!() : null };
};

/** 지금을 잰다 */
export function clockNow(clocks: Clocks = realClocks()): ClockStamp {
  return { wall: clocks.wall(), mono: clocks.mono ? clocks.mono() : null };
}

/**
 * from 부터 to 까지 흐른 밀리초. 두 시계 가운데 긴 쪽.
 * 앱 시계가 없는데 기기 시계가 거꾸로 가면 얼마나 흘렀는지 알 수 없어 Infinity(끝난 것으로 봄)
 */
export function elapsedMs(from: ClockStamp, to: ClockStamp): number {
  const wall = to.wall - from.wall;
  if (from.mono === null || to.mono === null) return wall >= 0 ? wall : Number.POSITIVE_INFINITY;
  return Math.max(to.mono - from.mono, wall);
}
