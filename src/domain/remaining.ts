// 남은 시간과 기한 표시, 서버가 준 기한(만료 시각)을 받아 글로만 바꾼다(기한 계산은 서버), 주인 진성민
// 쓰는 곳: CountdownRow(「23시간 55분 남았어요」 「2월 11일 20:14까지」), F2a QR 남은 시간(「2:59」), F2a 「연결 18:40」.
// 표시는 한국 시간(UTC+9) 기준. 기기 시간대와 상관없이 같은 글이 나오게 UTC 값에 9시간을 더해 읽는다.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const KST_OFFSET = 9 * HOUR;

/**
 * 기한을 밀리초로. 문자열이면 'YYYY-MM-DD' 부분을 되읽어 달력에 있는 날짜인지 확인한다.
 * JS Date 는 '2027-02-30' 을 3월 2일로 넘겨 버리므로, 그런 값은 잘못된 값(NaN)으로 본다.
 */
export function toTime(deadline: string | number | Date): number {
  const time = new Date(deadline).getTime();
  if (typeof deadline !== 'string' || Number.isNaN(time)) return time;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(deadline);
  if (!match) return time;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day ? time : NaN;
}

/** 기한까지 남은 밀리초. 지났으면 0 */
export function remainingMs(deadline: string | number | Date, now: number): number {
  const end = toTime(deadline);
  if (Number.isNaN(end)) throw new RangeError(`deadline: ${String(deadline)}`);
  return Math.max(0, end - now);
}

/** 기한 글자가 날짜로 읽히면 밀리초, 아니면 null(화면이 멈추지 않게 던지지 않는 판) */
export function parseDeadline(deadline: string | number | Date | null | undefined): number | null {
  if (deadline == null || deadline === '') return null;
  const time = toTime(deadline);
  return Number.isNaN(time) ? null : time;
}

/** 「1일 2시간」, 「23시간 55분」, 「3시간」, 「5분」, 「1분 미만」, 지났으면 「0분」. 분 아래는 버린다 */
export function formatRemaining(ms: number): string {
  if (ms <= 0) return '0분';
  if (ms < MINUTE) return '1분 미만';
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  const minutes = Math.floor((ms % HOUR) / MINUTE);
  if (days > 0) return hours > 0 ? `${days}일 ${hours}시간` : `${days}일`;
  if (hours > 0) return minutes > 0 ? `${hours}시간 ${minutes}분` : `${hours}시간`;
  return `${minutes}분`;
}

/** QR 처럼 짧은 남은 시간 「2:59」(분:초). 한 시간 넘으면 「1:02:03」 */
export function formatClock(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** 기한 「2월 11일 20:14」(한국 시간) */
export function formatDeadline(deadline: string | number | Date): string {
  const time = toTime(deadline);
  if (Number.isNaN(time)) throw new RangeError(`deadline: ${String(deadline)}`);
  const kst = new Date(time + KST_OFFSET);
  const hh = String(kst.getUTCHours()).padStart(2, '0');
  const mm = String(kst.getUTCMinutes()).padStart(2, '0');
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일 ${hh}:${mm}`;
}

/** 시각만 「18:40」(한국 시간). F2a 「연결 18:40」. 비었거나 날짜가 아니면 null(화면은 그 줄을 숨긴다) */
export function formatTimeOfDay(at: string | number | Date | null | undefined): string | null {
  const time = parseDeadline(at);
  if (time === null) return null;
  const kst = new Date(time + KST_OFFSET);
  return `${String(kst.getUTCHours()).padStart(2, '0')}:${String(kst.getUTCMinutes()).padStart(2, '0')}`;
}
