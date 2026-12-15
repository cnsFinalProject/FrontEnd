// 진행바 칸 상태 계산, StepProgress 가 쓴다, 주인 진성민
// RN 을 불러오지 않는다(node 테스트에서 읽음).

export type StepState = 'done' | 'current' | 'todo';

/**
 * 칸 수와 지금 칸 번호(0부터)로 칸마다 상태를 정한다.
 * 지금 칸 앞은 끝(done), 지금 칸은 current, 뒤는 남은 칸(todo).
 * current 가 칸 수 이상이면 모두 끝난 것으로, 0 보다 작으면 모두 남은 것으로 본다.
 */
export function stepStates(count: number, current: number): StepState[] {
  if (!Number.isInteger(count) || count < 0) throw new RangeError(`count: ${count}`);
  if (!Number.isInteger(current)) throw new RangeError(`current: ${current}`);
  return Array.from({ length: count }, (_, index) => {
    if (index < current) return 'done';
    if (index === current) return 'current';
    return 'todo';
  });
}

/** 읽기 도구 진행 값: 지금까지 들어온 칸 수(0 ~ 칸 수). 시작 전 0, 지금 칸까지 포함, 모두 끝이면 칸 수 */
export function stepProgressValue(count: number, current: number): { min: number; max: number; now: number } {
  return { min: 0, max: count, now: Math.min(count, Math.max(0, current + 1)) };
}

/** 화면 읽기 도구가 읽는 글. 예: 「4단계 중 3단계, 서명」 */
export function stepProgressLabel(steps: readonly string[], current: number): string {
  if (steps.length === 0) return '';
  if (current >= steps.length) return `${steps.length}단계 모두 끝남`;
  if (current < 0) return `${steps.length}단계 중 시작 전`;
  return `${steps.length}단계 중 ${current + 1}단계, ${steps[current]}`;
}
