// 금액 한글 읽기(「삼십만 원」), 피그마 F3a s1 빌릴 돈 아래 작은 글, 주인 진성민
// 잘못 적은 자릿수를 알아보게 돕는 글이다. 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

const DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const SMALL_UNITS = ['', '십', '백', '천'];
const BIG_UNITS = ['', '만', '억', '조'];

/** 0~9999 를 한글로. 십, 백, 천 앞의 「일」은 뺀다(「십오」, 「백」) */
function readGroup(value: number): string {
  let text = '';
  const digits = String(value).padStart(4, '0').split('').map(Number);
  digits.forEach((digit, i) => {
    if (digit === 0) return;
    const unit = SMALL_UNITS[3 - i];
    text += (digit === 1 && unit ? '' : DIGITS[digit]) + unit;
  });
  return text;
}

/** 「삼십만 원」, 「백이십오만 삼천 원」, 「만 원」. 0 이하나 정수가 아니면 빈 글 */
export function koreanWon(won: number): string {
  if (!Number.isSafeInteger(won) || won <= 0) return '';
  const parts: string[] = [];
  let rest = won;
  let unit = 0;
  while (rest > 0) {
    const group = rest % 10_000;
    if (group > 0) {
      // 만, 억 단위가 1 이면 「일」을 빼고 읽는다(「만 원」, 「억 원」)
      const read = group === 1 && unit > 0 ? '' : readGroup(group);
      parts.unshift(read + BIG_UNITS[unit]);
    }
    rest = Math.floor(rest / 10_000);
    unit += 1;
  }
  return `${parts.join(' ')} 원`;
}
