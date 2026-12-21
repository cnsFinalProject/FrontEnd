// 한 줄 글을 칸에 맞출 글자 배율(parts/FitText), 주인 탁유진
// 큰 금액이나 문서 번호처럼 잘리거나 중간에서 끊기면 안 되는 글을, 칸이 모자랄 때만 글자를 줄여 한 줄에 다 보이게 한다.
// 글 폭은 글자 크기에 비례한다(자간도 같이 줄인다). 칸이 넉넉하면 1(원래 크기, 390 폭 피그마 그대로).
// 가장 작은 글자 크기를 주면 그 아래로는 줄이지 않고, 그래도 안 들어가면 정해 둔 글자(문서 번호는 하이픈) 바로 뒤에서만 줄을 바꾼다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

/** 다시 잰 폭이 이만큼 안에서 맞으면 같은 값으로 본다(글자 그리기 반올림으로 재기가 끝없이 되풀이되지 않게) */
export const FIT_TOLERANCE = 1;

/**
 * 원래 크기 글 폭(natural)이 칸 폭(room)보다 넓으면 room / natural, 아니면 1.
 * 아직 재지 못했으면(0 이하) 1. 소수 셋째 자리에서 내려 칸을 넘지 않게 한다
 */
export function fitScale(natural: number, room: number): number {
  if (!(natural > 0) || !(room > 0) || natural <= room) return 1;
  return Math.floor((room / natural) * 1000) / 1000;
}

/**
 * 배율 scale 로 그린 글을 잰 폭(measured)으로 원래 크기 글 폭을 다시 정한다.
 * 앞 값(prev)으로 그렸을 때와 차이가 FIT_TOLERANCE 안이면 앞 값을 그대로 둔다
 */
export function nextNatural(prev: number, measured: number, scale: number): number {
  if (!(measured > 0) || !(scale > 0)) return prev;
  if (prev > 0 && Math.abs(prev * scale - measured) < FIT_TOLERANCE) return prev;
  return measured / scale;
}

/**
 * 그릴 배율과 줄바꿈. minScale = 가장 작은 글자 크기 / 원래 글자 크기(0 이면 칸에 맞을 때까지 줄인다, 큰 금액).
 * 칸에 맞는 배율이 minScale 보다 작으면 minScale 로 그리고, 나눌 자리가 있으면(canWrap) 그 자리에서 줄을 바꾼다
 */
export function fitPlan(natural: number, room: number, minScale: number, canWrap: boolean): { scale: number; wrap: boolean } {
  const fitted = fitScale(natural, room);
  if (fitted >= minScale) return { scale: fitted, wrap: false };
  return { scale: minScale, wrap: canWrap };
}

/** 정한 글자(chars) 바로 뒤에서 조각으로 나눈다. 「R-20270228-0002」, '-' → 「R-」, 「20270228-」, 「0002」. 숫자 중간은 나누지 않는다 */
export function splitAfter(text: string, chars: string): string[] {
  if (!chars) return [text];
  const parts: string[] = [];
  let start = 0;
  for (let index = 0; index < text.length - 1; index += 1) {
    if (chars.includes(text[index])) {
      parts.push(text.slice(start, index + 1));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}
