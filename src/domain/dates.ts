// 날짜 글자와 남은 날, 주인 탁유진
// 서버 날짜('YYYY-MM-DD')를 화면 글로 바꾼다. 표시는 한국 날짜(UTC+9) 기준이라 기기 시간대와 상관없이 같은 글이 나온다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

const DAY = 86_400_000;
const KST_OFFSET = 9 * 60 * 60 * 1000;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 날짜만 있는 값을 UTC 자정 밀리초로. 달력에 없는 날('2027-02-30')이나 모양이 다르면 NaN */
function dayTime(date: string): number {
  const match = DATE_ONLY.exec(date);
  if (!match) return NaN;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, day);
  const check = new Date(time);
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day ? time : NaN;
}

/** 시각(밀리초)의 한국 날짜 'YYYY-MM-DD' */
export function kstDateOf(time: number): string {
  return new Date(time + KST_OFFSET).toISOString().slice(0, 10);
}

/** 시각(ISO 글이나 밀리초)의 한국 날짜 「2026.10.02」 (F1h 가입한 날, 바꾼 날). 잘못된 값은 빈 글 */
export function dotDateOf(at: string | number): string {
  const time = typeof at === 'number' ? at : Date.parse(at);
  return Number.isNaN(time) ? '' : kstDateOf(time).replace(/-/g, '.');
}

/** 'YYYY-MM-DD' → 「2/7」 (홈 회차 막대). 잘못된 값은 빈 글 */
export function shortDate(date: string): string {
  const time = dayTime(date);
  if (Number.isNaN(time)) return '';
  const value = new Date(time);
  return `${value.getUTCMonth() + 1}/${value.getUTCDate()}`;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** 'YYYY-MM-DD' → 「2/28(일)」 (약속 상세 다음 갚을 날, 회차 원장). 잘못된 값은 빈 글 */
export function shortDateWithDay(date: string): string {
  const time = dayTime(date);
  if (Number.isNaN(time)) return '';
  return `${shortDate(date)}(${WEEKDAYS[new Date(time).getUTCDay()]})`;
}

/** 'YYYY-MM-DD' → 요일 한 글자 「일」. 잘못된 값은 빈 글 */
export function weekdayOf(date: string): string {
  const time = dayTime(date);
  return Number.isNaN(time) ? '' : WEEKDAYS[new Date(time).getUTCDay()];
}

/** 시각을 한국 시간 「2027.01.31 14:07」 로 (영수증 받은 시각, 보낸 시각). 잘못된 값은 빈 글 */
export function dotDateTimeOf(at: string): string {
  const time = Date.parse(at);
  if (Number.isNaN(time)) return '';
  const kst = new Date(time + KST_OFFSET).toISOString();
  return `${kst.slice(0, 10).replace(/-/g, '.')} ${kst.slice(11, 16)}`;
}

/** 시각을 한국 시간 「2/20 14:00」 로 (변경 요청 답 기한). 잘못된 값은 빈 글 */
export function shortDateTimeOf(at: string): string {
  const time = Date.parse(at);
  if (Number.isNaN(time)) return '';
  const kst = new Date(time + KST_OFFSET).toISOString();
  return `${shortDate(kst.slice(0, 10))} ${kst.slice(11, 16)}`;
}

/** 'YYYY-MM-DD' → 「2월 7일」 (읽기 도구 글). 잘못된 값은 빈 글 */
export function longDate(date: string): string {
  const time = dayTime(date);
  if (Number.isNaN(time)) return '';
  const value = new Date(time);
  return `${value.getUTCMonth() + 1}월 ${value.getUTCDate()}일`;
}

/** from 에서 to 까지 며칠(to 가 앞이면 음수). 둘 중 하나라도 잘못된 값이면 NaN */
export function daysBetween(from: string, to: string): number {
  return Math.round((dayTime(to) - dayTime(from)) / DAY);
}
