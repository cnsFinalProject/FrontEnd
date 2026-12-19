// 목업 모드 테스트 인증 창(src/features/auth/parts/TestIdentityWindow.tsx) 입력칸 글 다듬기와 검사, 주인 탁유진
// 12.19 포트원 창으로 바꾸며 앱 안 입력칸을 뺐다가, 목업 모드에서 포트원 창 대신 보일 테스트 창으로 다시 쓴다(12.19 사용자 결정).
// 피그마 F1h 1649:543 s1: 통신사, 이름, 생년월일 「1999.04.12」, 휴대폰 「010-1234-2280」, 인증번호 6자리, 3분.
// 입력은 숫자만 받아 점과 줄표를 앱이 넣는다. 테스트 창은 아무것도 보내지 않고, 실제 확인은 포트원 창과 서버가 한다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/** 통신사 고르기. 첫 값이 기본(피그마 「SKT」) */
export const CARRIERS = ['SKT', 'KT', 'LG U+', 'SKT 알뜰폰', 'KT 알뜰폰', 'LG U+ 알뜰폰'] as const;
export type Carrier = (typeof CARRIERS)[number];

/** 인증번호 자리 수와 유효 시간(피그마 「인증번호 6자리」, 「3분 안에 입력해야 해요」) */
export const CODE_LENGTH = 6;
export const CODE_TTL_MS = 180_000;

export type IdentityForm = { carrier: Carrier; name: string; birthDate: string; phone: string };

const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);

/** 「19990412」 → 「1999.04.12」 (치는 동안 점을 넣는다) */
export function formatBirthDate(input: string): string {
  const d = digits(input, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}.${d.slice(4)}`;
  return `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`;
}

/** 「01012342280」 → 「010-1234-2280」 (10자리는 3-3-4) */
export function formatPhone(input: string): string {
  const d = digits(input, 11);
  if (d.length <= 3) return d;
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

/** 인증번호 칸: 숫자 6자리까지 */
export function formatCode(input: string): string {
  return digits(input, CODE_LENGTH);
}

/** 달력에 있는 날이고 오늘보다 앞인지(today 는 'YYYY-MM-DD') */
export function isValidBirthDate(value: string, today: string): boolean {
  const match = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real && year >= 1900 && `${match[1]}-${match[2]}-${match[3]}` <= today;
}

export function isValidPhone(value: string): boolean {
  return /^01[016789]\d{7,8}$/.test(value.replace(/-/g, ''));
}

/** 이름은 빈칸을 빼고 2자 이상 */
export function isValidName(value: string): boolean {
  return value.trim().length >= 2;
}

/** 「인증번호 받기」를 누를 수 있는지 */
export function canRequestCode(form: IdentityForm, today: string): boolean {
  return isValidName(form.name) && isValidBirthDate(form.birthDate, today) && isValidPhone(form.phone);
}

/** 인증번호를 받은 때(sentAt)부터 now 까지 남은 시간(ms, 0 이상). 아직 안 받았으면 null */
export function codeLeftMs(sentAt: number | null, now: number): number | null {
  return sentAt === null ? null : Math.max(0, sentAt + CODE_TTL_MS - now);
}

/**
 * 「인증 완료」를 받을지: 인증번호를 받았고, now 가 3분 안이고, 숫자 6자리.
 * 누를 때는 now 에 누른 순간(Date.now())을 넣는다. 1초마다 읽는 시각은 늦을 수 있어 3분이 막 지난 코드를 받을 수 있다(PR #54 코드레빗)
 */
export function canFinishCode(sentAt: number | null, code: string, now: number): boolean {
  const left = codeLeftMs(sentAt, now);
  return left !== null && left > 0 && code.length === CODE_LENGTH;
}

/** 남은 시간 막대 채움(0~1) */
export function codeTimeRatio(leftMs: number): number {
  return Math.min(1, Math.max(0, leftMs / CODE_TTL_MS));
}

/** 기기 시각 기준 오늘 'YYYY-MM-DD'(생년월일이 오늘보다 앞인지 볼 때) */
export function localToday(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
