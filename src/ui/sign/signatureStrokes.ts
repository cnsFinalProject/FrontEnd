// 손서명 선 모양과 SVG 경로(순수 함수), 주인 진성민
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

export type SignPoint = { x: number; y: number };
/** 손가락을 한 번 대고 뗄 때까지의 점들 */
export type SignStroke = SignPoint[];

const round = (value: number) => Math.round(value * 10) / 10;

/** 선 하나를 SVG 경로로. 점 하나(톡 찍음)도 보이게 아주 짧은 선으로 그린다 */
export function strokePath(stroke: SignStroke): string {
  if (stroke.length === 0) return '';
  const [first, ...rest] = stroke;
  const head = `M${round(first.x)} ${round(first.y)}`;
  if (rest.length === 0) return `${head} L${round(first.x + 0.1)} ${round(first.y + 0.1)}`;
  return `${head} ${rest.map((point) => `L${round(point.x)} ${round(point.y)}`).join(' ')}`;
}

/**
 * 선 좌표의 가로 폭(SVG viewBox 폭). 선은 서명칸 실제 폭과 상관없이 이 폭 기준으로 쌓고, 그릴 때 서명칸 폭에 맞춰 늘이거나 줄인다
 * (viewBox 0 0 PAD_VIEW_WIDTH 높이, preserveAspectRatio none). 서명한 뒤 창 폭이 줄거나(데스크톱 웹) 기기를 돌려도 서명 전체가 칸 안에 남는다(PR #79 코드래빗).
 * 세로는 서명칸 높이 그대로라 늘이지 않는다
 */
export const PAD_VIEW_WIDTH = 320;

/** 서명칸 안 손가락 자리(px)를 선 좌표로. padWidth 는 지금 서명칸 폭(아직 재지 않았으면 0, 그때는 그대로) */
export function toViewPoint(location: { x: number; y: number }, padWidth: number, padHeight: number): SignPoint {
  const x = padWidth > 0 ? (Math.max(0, Math.min(padWidth, location.x)) * PAD_VIEW_WIDTH) / padWidth : Math.max(0, Math.min(PAD_VIEW_WIDTH, location.x));
  return { x, y: Math.max(0, Math.min(padHeight, location.y)) };
}

/** 서명으로 볼 만큼 그렸는지. 톡 찍은 점 몇 개만으로는 서명이 아니다(선 길이 합 24 이상, 선 좌표 기준) */
export const MIN_SIGN_LENGTH = 24;

export function strokeLength(strokes: readonly SignStroke[]): number {
  let total = 0;
  for (const stroke of strokes) {
    for (let i = 1; i < stroke.length; i += 1) total += Math.hypot(stroke[i].x - stroke[i - 1].x, stroke[i].y - stroke[i - 1].y);
  }
  return total;
}

export function isSigned(strokes: readonly SignStroke[]): boolean {
  return strokeLength(strokes) >= MIN_SIGN_LENGTH;
}
