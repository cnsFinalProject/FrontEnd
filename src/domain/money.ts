// 금액 글자, 주인 탁유진
// 디자인 규칙 3번(주인공 숫자 하나)과 12.03 결정(「2만 8천 원」 식)을 따른다. 띄어쓰기는 피그마 1208 홈, 상세와 같게 「9만 원」.
//   만 원 단위로 떨어지면       39만 원      (숫자 「39」 + 단위 「만 원」, 홈 돈 타일은 둘을 다른 크기로 그린다)
//   천 원 단위로 떨어지면       2만 8천 원
//   그 밖                        28,500원
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

/** 세 자리마다 쉼표. Hermes 의 toLocaleString 은 기기마다 달라 직접 넣는다 */
export function withComma(value: number): string {
  return String(Math.trunc(Math.abs(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 숫자 부분과 단위 부분. 붙이면 화면 글(「39만 원」, 「2만 8천 원」, 「28,500원」) */
export function moneyParts(won: number): { num: string; unit: string } {
  const value = Math.max(0, Math.round(won));
  if (value === 0) return { num: '0', unit: '원' };
  const man = Math.floor(value / 10_000);
  const rest = value % 10_000;
  if (rest === 0) return { num: withComma(man), unit: '만 원' };
  if (rest % 1_000 === 0) {
    const cheon = `${rest / 1_000}천`;
    return { num: man > 0 ? `${withComma(man)}만 ${cheon}` : cheon, unit: ' 원' };
  }
  return { num: withComma(value), unit: '원' };
}

/** 「39만 원」 */
export function moneyText(won: number): string {
  const { num, unit } = moneyParts(won);
  return num + unit;
}

/**
 * 단위를 붙여 쓴 금액 「13만원」, 「2만 8천원」, 「28,500원」(디자인 규칙 5.2, 12.03 결정).
 * 12.18 이후 새 판(약속 상세 F5a, F5c, 영수증 F6f)이 이 표기다. 홈, 협상은 아직 moneyText(「9만 원」)를 쓴다
 */
export function moneyTight(won: number): string {
  return moneyText(won).replace(/ 원$/, '원');
}
