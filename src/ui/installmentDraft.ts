// InstallmentEditor 의 숫자 칸 규칙(순수 함수), 주인 진성민
// 쓰는 숫자는 누를 때마다 화면(부모) 금액에 넣는다. 그래서 「완료」 없이 보내기를 눌러도 보이는 금액으로 검사하고, 칸을 닫을 때 따로 넣을 것이 없다.

/** 숫자만 남긴 칸 글(최대 9자리) */
export function wonDigits(text: string): string {
  return text.replace(/[^0-9]/g, '').slice(0, 9);
}

/** 원 단위 정수로. 비었으면 0 */
export function parseWon(text: string): number {
  return Number(wonDigits(text) || '0');
}

/**
 * 열린 칸에 보일 글. 쓰던 글(draft)이 지금 금액과 같으면 그대로(지워서 빈 칸인 것도 0 원으로 같음),
 * 다르면(「초기화」처럼 밖에서 금액을 바꿈) 지금 금액
 */
export function shownDraft(draft: string, amount: number): string {
  return parseWon(draft) === amount ? draft : String(amount);
}
