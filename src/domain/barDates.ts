// 회차 막대 날짜가 서로 겹칠 때만 앞쪽 날짜를 감춘다. 주인 탁유진(4.5.1 리뷰, PR #61, 총괄 결정 12-21)
// 회차가 많으면(BAR_DATE_LIMIT 넘음) 이번 차례와 연체 칸에만 날짜를 쓰는데, 칸이 날짜보다 좁으면(12회차 칸 약 23~27, 「11/30」 약 33)
// 칸 오른쪽으로 넘친 날짜가 뒤 칸의 날짜와 겹친다. 오른쪽(나중 회차)부터 왼쪽으로 보며 이미 남긴 날짜와 겹치지 않는 날짜만 남긴다.
// 그래서 이번 차례 날짜와 가장 최근 연체 날짜가 남는다. 겹치지 않으면(6회차까지, 8회차 등) 모든 날짜가 그대로다.
// 감춰도 막대 색은 그대로이고 날짜 글만 비운다(회차 원장에는 모든 날짜가 있다). 그리기는 src/ui/BarDateRow.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

/**
 * 날짜 글 한 자 폭(글자 크기 배). Noto Sans KR Bold 를 웹에서 잰 값(숫자는 tabular-nums 로 모두 0.591, 「/」 0.388)보다 조금 크게 잡는다.
 * 숫자와 「/」 말고는 날짜에 쓰지 않지만, 다른 글자가 오면 숫자 폭으로 본다
 */
export const DATE_DIGIT_EM = 0.6;
export const DATE_SLASH_EM = 0.4;

/** 날짜 글 폭 어림. 「11/30」 12 → 33.6(잰 값 33.0), 10 → 28(잰 값 27.5) */
export function dateTextWidth(text: string, fontSize: number): number {
  let em = 0;
  for (const char of text) em += char === '/' ? DATE_SLASH_EM : DATE_DIGIT_EM;
  return em * fontSize;
}

/**
 * 보일 날짜 칸의 key. 칸은 모두 같은 폭(cellWidth)이고 칸 사이는 gap, 날짜는 칸 왼쪽에서 시작해 오른쪽으로 넘칠 수 있다.
 * 날짜가 없는 칸은 넣지 않는다. 앞 날짜의 끝이 남긴 뒤 날짜의 시작을 넘을 때만 겹친 것으로 본다(딱 붙는 것은 남긴다).
 * fontScale 은 휴대폰 글자 크기 배율(설정에서 키우면 날짜 글도 커진다). 1 이면 스타일의 글자 크기 그대로
 */
export function shownBarDates(
  bars: readonly { key: string; date: string | null }[],
  cellWidth: number,
  gap: number,
  fontSize: number,
  fontScale = 1,
): Set<string> {
  const shown = new Set<string>();
  // 지금까지 남긴 날짜 가운데 가장 왼쪽 날짜가 시작하는 곳
  let nextStart = Number.POSITIVE_INFINITY;
  for (let index = bars.length - 1; index >= 0; index -= 1) {
    const { key, date } = bars[index];
    if (!date) continue;
    const start = index * (cellWidth + gap);
    if (start + dateTextWidth(date, fontSize * fontScale) > nextStart) continue;
    shown.add(key);
    nextStart = start;
  }
  return shown;
}
