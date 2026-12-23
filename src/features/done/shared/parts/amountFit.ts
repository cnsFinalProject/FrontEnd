// 끝난 약속 카드(ClosedCard) 큰 금액 자리 계산, 주인 탁유진(13번)
// 금액은 자르지 않는다. 이름 알약 옆 자리(room)보다 원래 폭이 넓으면 글자 크기만 줄이고(scale), 재기 전 첫 화면에서는
// 넘칠 것 같은 금액만 잴 때까지 감춘다(알약 위에 크게 그렸다 줄어들지 않게). 짧은 금액은 바로 그린다.
// 이 파일은 node --test 로 바로 돌리므로 react-native 와 '@/' 경로 별칭을 쓰지 않는다.

/** 금액 글 폭 어림(글자 크기 배수, Black 38 실측 「30만원」 112 에 맞춤): 한글 0.95, 숫자 0.56, 쉼표 0.28, 그 밖 0.6 */
export function roughWidth(text: string, fontSize: number): number {
  let em = 0;
  for (const char of text) em += /[가-힣]/.test(char) ? 0.95 : /\d/.test(char) ? 0.56 : char === ',' ? 0.28 : 0.6;
  return em * fontSize;
}

/**
 * 금액을 그릴 모양. natural = 잰 원래 폭(재기 전이면 null), room = 알약 옆 자리(재기 전이면 화면 폭으로 어림한 자리).
 * scale: 1 보다 작으면 그만큼 글자 크기를 줄인다(글자 모양 차이로 넘치지 않게 2% 더). hidden: 재기 전이고 넘칠 것 같아 감춘다
 */
export function amountFit(amount: string, natural: number | null, room: number, fontSize: number): { scale: number; hidden: boolean } {
  if (natural === null) return { scale: 1, hidden: amount !== '' && roughWidth(amount, fontSize) > room };
  return { scale: natural > room ? (Math.max(room, 1) / natural) * 0.98 : 1, hidden: false };
}
