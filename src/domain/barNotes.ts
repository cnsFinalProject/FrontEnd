// 회차 막대 아래 글(「2-1회 7만원」)을 칸 폭에 맞춰 그릴 모양. 주인 탁유진(4.5.2 리뷰, PR #65 진성민)
// 회차가 7칸 이상이면 글을 모두 뺀다(같은 회차와 금액이 바로 아래 「다음 받을 날」 타일에 있다).
// 6칸까지는 한 줄에 들어가면 그대로 두고, 아니면 회차와 금액 사이에서만 줄을 바꾼다(「2-1회」, 「2만 8천원」 안에서는 끊지 않음).
// 두 줄로도 칸보다 넓으면 글자를 9 까지 줄이고, 그래도 넘치면 그 칸 글을 뺀다.
// 390 폭(F6e 4칸, 칸 약 76, 「2-1회 7만원」 약 51)은 한 줄 원래 크기 그대로라 피그마와 같다. 그리기는 src/ui/InstallmentBar.
// 글 폭은 Noto Sans KR Medium 을 웹에서 잰 값보다 조금 크게 어림한다(barDates 와 같은 방식, 휴대폰 글자 크기 배율을 곱함).
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

/** 막대 아래 글을 쓰는 가장 많은 칸 수. 넘으면(7칸 이상) 글을 모두 뺀다. 날짜를 이번 차례와 연체만 쓰는 촘촘한 줄(homeCards BAR_DATE_LIMIT)과 같은 수 */
export const BAR_NOTE_LIMIT = 6;

/** 칸에 맞추려고 줄일 수 있는 가장 작은 글자 배율(10 → 9). 더 줄여야 하면 그 칸 글을 뺀다 */
export const BAR_NOTE_MIN_SCALE = 0.9;

/**
 * 글자 한 자 폭(글자 크기 배). Noto Sans KR Medium 10 을 웹에서 잰 값(한글 0.92, 숫자 tabular-nums 0.57, 쉼표 0.30,
 * 하이픈 0.36, 띄어쓰기 0.28)보다 조금 크게 잡는다. 그 밖의 글자는 한글 폭으로 본다
 */
const NOTE_EM = { wide: 0.95, digit: 0.6, comma: 0.32, hyphen: 0.4, space: 0.3 } as const;

/** 막대 아래 글 폭 어림. 「2-1회 7만원」 10 → 53.5(잰 값 50.5) */
export function noteTextWidth(text: string, fontSize: number): number {
  let em = 0;
  for (const char of text) {
    if (char >= '0' && char <= '9') em += NOTE_EM.digit;
    else if (char === ',' || char === '.') em += NOTE_EM.comma;
    else if (char === '-') em += NOTE_EM.hyphen;
    else if (char === ' ') em += NOTE_EM.space;
    else em += NOTE_EM.wide;
  }
  return em * fontSize;
}

/** 칸 수가 한도(BAR_NOTE_LIMIT)를 넘으면 null(글을 모두 뺌), 아니면 받은 글 그대로 */
export function shownBarNotes<T>(barCount: number, notes: T | null | undefined): T | null {
  return barCount > BAR_NOTE_LIMIT ? null : (notes ?? null);
}

/** 한 칸 폭: 줄 폭에서 칸 사이를 빼고 칸 수로 나눈다(칸은 모두 같은 폭) */
export function barCellWidth(rowWidth: number, barCount: number, gap: number): number {
  return barCount > 0 ? (rowWidth - gap * (barCount - 1)) / barCount : 0;
}

/** 회차 「2-1회」와 금액 「7만원」, 「2만 8천원」. 글은 「{회차}회 {금액}」 모양이라 첫 띄어쓰기에서만 나눈다(금액 안의 띄어쓰기는 나누지 않음) */
export function splitBarNote(note: string): string[] {
  const at = note.indexOf(' ');
  return at > 0 ? [note.slice(0, at), note.slice(at + 1)] : [note];
}

/** 한 칸 글을 그릴 모양: 글(두 줄이면 회차와 금액 사이에 줄바꿈)과 글자 배율(1 이면 원래 크기) */
export type BarNotePlan = { text: string; scale: number };

/**
 * 한 칸 글을 그릴 모양. 그 칸에 글을 쓰지 않으면 null.
 * cellWidth 를 아직 재지 못했으면 원래 크기 한 줄. fontScale 은 휴대폰 글자 크기 배율(BarDateRow 와 같음, 웹과 기본 설정은 1)
 */
export function barNotePlan(note: string, cellWidth: number | null, fontSize: number, fontScale = 1): BarNotePlan | null {
  if (cellWidth === null) return { text: note, scale: 1 };
  const size = fontSize * fontScale;
  if (noteTextWidth(note, size) <= cellWidth) return { text: note, scale: 1 };
  const lines = splitBarNote(note);
  const widest = Math.max(...lines.map((line) => noteTextWidth(line, size)));
  const scale = Math.min(1, Math.floor((cellWidth / widest) * 1000) / 1000);
  if (!(scale >= BAR_NOTE_MIN_SCALE)) return null;
  return { text: lines.join('\n'), scale };
}
