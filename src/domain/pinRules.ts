// PIN 정하기 규칙(F1d, 나중에 F1j, F10g), 주인 탁유진
// 기능명세 v0.21 F-USR-08-2: 6자리, 두 번 눌러 같아야 저장. 받지 않는 번호 세 가지 = 같은 숫자 3번 이어짐(111),
// 이어지는 숫자 3개(123, 321), 생년월일처럼 남이 알기 쉬운 번호(피그마 예시 0412). 최종 판단은 서버(PIN_POLICY)가 한다.
// 생년월일은 월일 4자리(0412)가 들어 있거나, 6자리가 생년월일(990412)과 같을 때로 본다.
// 이 파일은 node --test 로도 읽는다. PIN 은 로그, 테스트 이름, 화면 글에 남기지 않는다.

export type PinProblem = 'repeat' | 'sequence' | 'birth';

/** 같은 숫자가 3번 이어지는지(111) */
function hasRepeat(pin: string): boolean {
  return /(\d)\1\1/.test(pin);
}

/** 1씩 오르거나 내리는 숫자 3개가 이어지는지(123, 987). 9 다음 0 은 이어진 것으로 보지 않는다 */
function hasSequence(pin: string): boolean {
  for (let i = 0; i + 2 < pin.length; i += 1) {
    const a = Number(pin[i]);
    const b = Number(pin[i + 1]);
    const c = Number(pin[i + 2]);
    if ((b - a === 1 && c - b === 1) || (a - b === 1 && b - c === 1)) return true;
  }
  return false;
}

/** 생년월일('YYYY-MM-DD')의 월일이 들어 있거나 6자리 생년월일과 같은지 */
function hasBirth(pin: string, birthDate: string | null | undefined): boolean {
  const match = birthDate ? /^(\d{2})(\d{2})-(\d{2})-(\d{2})$/.exec(birthDate) : null;
  if (!match) return false;
  const [, , yy, mm, dd] = match;
  return pin.includes(`${mm}${dd}`) || pin === `${yy}${mm}${dd}`;
}

/** 쓸 수 없는 까닭(첫 번째 하나). 쓸 수 있으면 null. 생년월일을 아직 모르면 그 검사는 건너뛴다(서버가 다시 본다) */
export function pinProblem(pin: string, birthDate?: string | null): PinProblem | null {
  if (hasRepeat(pin)) return 'repeat';
  if (hasSequence(pin)) return 'sequence';
  if (hasBirth(pin, birthDate)) return 'birth';
  return null;
}

/** 피그마 F1d s1 「이런 번호는 쓸 수 없어요」 예시 칩 */
export const PIN_BAD_EXAMPLES = [
  { sample: '111', label: '같은 숫자' },
  { sample: '123', label: '이어지는 숫자' },
  { sample: '0412', label: '생년월일' },
] as const;
