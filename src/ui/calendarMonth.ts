// 달력 한 달 칸 계산(DateSheet), 주인 진성민
// 날짜는 'YYYY-MM-DD' 글로만 다룬다(UTC 자정 기준이라 기기 시간대와 상관없음). 이 파일은 node --test 로도 읽는다.

export type MonthKey = { year: number; month: number };

export type DayCell = {
  /** 'YYYY-MM-DD'. 앞뒤 빈칸이면 null */
  date: string | null;
  day: number | null;
  /** min~max 밖이면 고를 수 없음 */
  disabled: boolean;
};

const pad = (value: number) => String(value).padStart(2, '0');

export function toDateText(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** 'YYYY-MM-DD' 의 달. 잘못된 값이면 null */
export function monthOf(date: string | null | undefined): MonthKey | null {
  const match = date ? /^(\d{4})-(\d{2})-\d{2}$/.exec(date) : null;
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) };
}

/** n 달 뒤(음수면 앞) */
export function shiftMonth(key: MonthKey, n: number): MonthKey {
  const index = key.year * 12 + (key.month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** a 가 b 보다 앞 달이면 음수, 같으면 0 */
export function compareMonth(a: MonthKey, b: MonthKey): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

/**
 * 한 달을 일요일부터 7칸씩 줄로 나눈다. 첫 주 앞과 마지막 주 뒤는 빈칸.
 * min, max 는 'YYYY-MM-DD'(포함). 그 밖의 날은 disabled
 */
export function monthWeeks(key: MonthKey, min?: string, max?: string): DayCell[][] {
  const first = new Date(Date.UTC(key.year, key.month - 1, 1));
  const days = new Date(Date.UTC(key.year, key.month, 0)).getUTCDate();
  const cells: DayCell[] = Array.from({ length: first.getUTCDay() }, () => ({ date: null, day: null, disabled: true }));
  for (let day = 1; day <= days; day += 1) {
    const date = toDateText(key.year, key.month, day);
    cells.push({ date, day, disabled: (min !== undefined && date < min) || (max !== undefined && date > max) });
  }
  while (cells.length % 7 !== 0) cells.push({ date: null, day: null, disabled: true });
  const weeks: DayCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** 「2027년 4월」 */
export function monthTitle(key: MonthKey): string {
  return `${key.year}년 ${key.month}월`;
}

/** 처음 고른 상태로 둘 날. min~max 밖이면(예: 오래된 상대 제안의 기한) 고르지 않은 상태(null)로 시작해 막힌 날이 그대로 넘어가지 않게 한다 */
export function pickableDate(value: string | null | undefined, min: string, max?: string): string | null {
  if (!value || !monthOf(value)) return null;
  if (value < min) return null;
  if (max && value > max) return null;
  return value;
}

/** 읽기 도구 날짜 이름 「2027년 4월 30일」. 해를 넘겨 넘겨도 헷갈리지 않게 해를 넣는다 */
export function dayLabel(key: MonthKey, day: number): string {
  return `${key.year}년 ${key.month}월 ${day}일`;
}
