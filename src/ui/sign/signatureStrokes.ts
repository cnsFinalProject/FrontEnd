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

/** 서명으로 볼 만큼 그렸는지. 톡 찍은 점 몇 개만으로는 서명이 아니다(선 길이 합 24 이상) */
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
