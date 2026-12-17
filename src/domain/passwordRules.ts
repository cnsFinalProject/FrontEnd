// 비밀번호 규칙, 주인 탁유진
// 기능명세 F-USR-01: 8자 이상, 영문 소문자, 숫자, 특수문자를 모두 넣는다. 재설정(F-USR-04-2)도 가입과 같은 규칙이다.
// 화면(F1h 이어서)은 규칙 알약 4개를 칸마다 켜고, 처음 어긋난 규칙 하나를 칸 아래 글로 보인다(피그마 1649:979).
// 서버가 최종으로 판단한다(PASSWORD_POLICY). 앱은 보내기 전에 미리 알려 줄 뿐이다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

export type PasswordRule = 'length' | 'lower' | 'digit' | 'special';

export const PASSWORD_MIN_LENGTH = 8;

/** 알약 순서와 글(피그마 F1h 이어서 1649:819) */
export const PASSWORD_RULES: readonly { rule: PasswordRule; label: string; missing: string }[] = [
  { rule: 'length', label: '8자 이상', missing: '8자 이상으로 써 주세요' },
  { rule: 'lower', label: '영문 소문자', missing: '영문 소문자를 하나 넣어 주세요' },
  { rule: 'digit', label: '숫자', missing: '숫자를 하나 넣어 주세요' },
  { rule: 'special', label: '특수문자', missing: '특수문자를 하나 넣어 주세요' },
];

/** 규칙마다 지켰는지 */
export function passwordRuleState(password: string): Record<PasswordRule, boolean> {
  return {
    length: [...password].length >= PASSWORD_MIN_LENGTH,
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
    // 영문, 숫자, 빈칸이 아닌 글자. 한글은 특수문자로 보지 않는다
    special: /[!-/:-@[-`{-~]/.test(password),
  };
}

export function isPasswordValid(password: string): boolean {
  const state = passwordRuleState(password);
  return PASSWORD_RULES.every(({ rule }) => state[rule]) && !/\s/.test(password);
}

/** 칸 아래 빨강 글. 지켰으면 null. 빈칸이 있으면 「빈칸 없이 써 주세요」(피그마에 없어 새로 지음) */
export function passwordProblem(password: string): string | null {
  if (/\s/.test(password)) return '빈칸 없이 써 주세요';
  const state = passwordRuleState(password);
  const first = PASSWORD_RULES.find(({ rule }) => !state[rule]);
  return first ? first.missing : null;
}
