// 토스트 보이는 시간, toast.ts 가 쓴다, 주인 진성민
// RN 을 불러오지 않는다(node 테스트에서 읽음).

/** 글만 있으면 2초(frontend.md), 누를 것(되돌리기, 「PDF 보기」)이 있으면 누를 시간을 주려고 4초 */
export function toastDuration(options: { hasAction?: boolean } = {}): number {
  return options.hasAction ? 4000 : 2000;
}
