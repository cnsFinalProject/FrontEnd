// 7o 회차 직접 고치기의 셈과 글, 주인 진성민(4.6.13)
// 안 끝난 회차 전부를 한 표에서 고친다. 원래 회차는 뺄 수 없고(API-CTR-29 newSchedule 은 안 끝난 회차 전부), 더한 회차만 다시 뺀다.
// 합계는 남은 돈 그대로, 날짜는 원래 날짜보다 앞당길 수 없고 다음 회차 전날까지다(F-CTR-26). 서버가 다시 검사한다(SCHEDULE_INVALID).
// 더한 회차는 앞뒤 원래 회차 하나를 나눈 것으로 보고 이름을 붙인다: 2회차 뒤에 더하면 2-1회차, 2-2회차.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeRequest, ChangeType, ScheduleItem } from '../types/index.ts';
import type { DialogCopy } from './bundleReceived.ts';
import { sameSchedule } from './changeRequest.ts';
import { installmentName } from './contractDetail.ts';
import { moneyText } from './money.ts';
import { addDays, DAILY_LIMIT_WON, MAX_INSTALLMENTS, sumAmount } from './schedule.ts';

export type DirectRow = {
  key: string;
  /** 원래 회차 번호. 더한 회차면 null */
  label: string | null;
  /** 아직 안 고른 새 회차면 null */
  dueDate: string | null;
  /** 아직 안 적은 새 회차면 0 */
  amount: number;
};
/** 날짜 순서로 놓고 보낼 번호를 붙인 줄. 날짜가 없는 새 회차는 맨 아래이고 번호가 없다 */
export type ArrangedRow = DirectRow & { sendLabel: string | null };

const later = (a: string, b: string): string => (a > b ? a : b);

/** 일정(지금 일정, 7a 에서 고치던 안, 거절된 안)을 표의 줄로. 원래 회차를 다 찾지 못하면 null */
export function directRows(open: readonly ScheduleItem[], plan: readonly ScheduleItem[]): DirectRow[] | null {
  const found = new Set<string>();
  const rows = plan.map(({ label, dueDate, amount }): DirectRow | null => {
    const origin = open.find((item) => label === item.label || label.startsWith(`${item.label}-`));
    if (!origin) return null;
    const first = !found.has(origin.label);
    found.add(origin.label);
    return { key: label, label: first ? origin.label : null, dueDate, amount };
  });
  return found.size === open.length && rows.every((row) => row !== null) ? rows : null;
}

/** 거절된 안을 직접 고치기로 열 때. 그사이 회차가 바뀌었으면 null */
export const directFromPlan = (open: readonly ScheduleItem[], change: Pick<ChangeRequest, 'before' | 'after'>): DirectRow[] | null =>
  sameSchedule(open, change.before) ? directRows(open, change.after) : null;

/** 날짜 순서로 놓고 번호를 붙인다. 더한 회차는 뒤 원래 회차의 원래 날짜부터는 그 회차를, 그 앞이면 앞 원래 회차를 나눈 것이다 */
export function arrange(open: readonly ScheduleItem[], rows: readonly DirectRow[]): ArrangedRow[] {
  const dated = rows.flatMap((row) => (row.dueDate === null ? [] : [{ row, dueDate: row.dueDate }])).sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0));
  const owners = dated.map(({ row, dueDate }, index) => {
    if (row.label !== null) return row.label;
    const before = dated.slice(0, index).findLast((one) => one.row.label !== null)?.row.label;
    const after = dated.slice(index + 1).find((one) => one.row.label !== null)?.row.label;
    const next = open.find(({ label }) => label === after);
    return next && (before === undefined || before === null || dueDate >= next.dueDate) ? next.label : (before ?? open[0]?.label ?? '');
  });
  const count = (label: string, until = owners.length) => owners.slice(0, until).filter((one) => one === label).length;
  return [
    ...dated.map(({ row }, index) => ({ ...row, sendLabel: count(owners[index]) > 1 ? `${owners[index]}-${count(owners[index], index + 1)}` : owners[index] })),
    ...rows.filter(({ dueDate }) => dueDate === null).map((row) => ({ ...row, sendLabel: null })),
  ];
}

/** 보낼 새 일정(안 끝난 회차 전부). 날짜를 안 고른 회차가 있으면 null */
export function directSchedule(open: readonly ScheduleItem[], rows: readonly DirectRow[]): ScheduleItem[] | null {
  const items = arrange(open, rows).flatMap(({ sendLabel, dueDate, amount }) => (sendLabel === null || dueDate === null ? [] : [{ label: sendLabel, dueDate, amount }]));
  return items.length === rows.length ? items : null;
}

/** 회차가 늘면 나누기, 아니면 미루기. 요청 하나에 하나만 적는다(API-CTR-29 type) */
export const directType = (rows: readonly DirectRow[]): ChangeType => (rows.some(({ label }) => label === null) ? 'SPLIT' : 'POSTPONE');

export type DateRange = { min: string; max?: string; /** 고를 날이 없음: 먼저 미뤄야 하는 다음 회차 번호 */ blockedBy: string | null };
/** 그 줄에서 고를 수 있는 날. 다음 회차가 이미 지난 날이면 그 회차도 옮겨야 하므로 끝으로 치지 않는다 */
export function dateRange(open: readonly ScheduleItem[], rows: readonly DirectRow[], key: string, today: string): DateRange {
  const row = rows.find((one) => one.key === key);
  const index = open.findIndex(({ label }) => label === row?.label);
  if (index < 0) return { min: later(open[0]?.dueDate ?? today, today), blockedBy: null };
  const dateOf = (label: string) => rows.find((one) => one.label === label)?.dueDate ?? null;
  const previous = index > 0 ? dateOf(open[index - 1].label) : null;
  const floor = later(open[index].dueDate, today);
  const min = previous === null ? floor : later(floor, addDays(previous, 1));
  const next = open.slice(index + 1).find(({ label }) => (dateOf(label) ?? '') >= today);
  const nextDate = next ? dateOf(next.label) : null;
  if (!next || nextDate === null) return { min, blockedBy: null };
  const max = addDays(nextDate, -1);
  return { min, max, blockedBy: max < min ? next.label : null };
}

/** 새 회차를 맨 아래에 더한다 */
export function addRow(rows: readonly DirectRow[]): DirectRow[] {
  const used = new Set(rows.map(({ key }) => key));
  let number = 1;
  while (used.has(`new-${number}`)) number += 1;
  return [...rows, { key: `new-${number}`, label: null, dueDate: null, amount: 0 }];
}
export const canAddRow = (rows: readonly DirectRow[]): boolean => rows.length < MAX_INSTALLMENTS;

/** 더한 회차를 뺀다. 그래서 모자라는 만큼은 나눴던 원래 회차에 되돌린다. 날짜를 안 골라 어느 회차를 나눴는지 모르면 원래보다 줄어든 회차부터 원래 금액까지 채운다 */
export function removeRow(open: readonly ScheduleItem[], rows: readonly DirectRow[], key: string, total: number): DirectRow[] {
  const gone = rows.find((row) => row.key === key);
  if (!gone || gone.label !== null) return [...rows];
  const rest = rows.filter((row) => row !== gone);
  let back = Math.min(gone.amount, Math.max(0, total - sumAmount(rest)));
  if (gone.dueDate === null)
    return rest.map((row) => {
      const origin = open.find(({ label }) => label === row.label);
      // 이미 나눈 회차면 나눈 조각까지 더해 본다
      const held = origin ? sumAmount(arrange(open, rest).filter(({ sendLabel }) => sendLabel === origin.label || sendLabel?.startsWith(`${origin.label}-`))) : 0;
      const fill = origin ? Math.min(back, Math.max(0, origin.amount - held)) : 0;
      back -= fill;
      return fill > 0 ? { ...row, amount: row.amount + fill } : row;
    });
  const mine = arrange(open, rows).find((row) => row.key === key)?.sendLabel;
  const owner = open.find(({ label }) => mine?.startsWith(`${label}-`))?.label;
  return rest.map((row) => (row.label !== null && row.label === owner ? { ...row, amount: row.amount + back } : row));
}

/** COUNT 더한 회차 때문에 회차 상한을 넘음(가져온 안), FILL 새 회차가 비었음, PAST 지난 날짜, ORDER 같은 날이거나 순서가 뒤바뀜, SUM 합계가 다름, AMOUNT 0원이거나 한도 넘음, SAME 지금 일정 그대로 */
export type DirectProblem = { kind: 'COUNT' | 'FILL' | 'PAST' | 'ORDER' | 'SUM' | 'AMOUNT' | 'SAME'; /** 고칠 줄 */ key: string | null };

export function directProblem(open: readonly ScheduleItem[], rows: readonly DirectRow[], total: number, today: string): DirectProblem | null {
  const list = arrange(open, rows);
  const at = (kind: DirectProblem['kind'], found: DirectRow | undefined): DirectProblem | null => (found ? { kind, key: found.key } : null);
  const origins = list.filter(({ label }) => label !== null);
  const swapped = origins.find(({ label }, index) => label !== open[index]?.label);
  return (
    (rows.length > Math.max(MAX_INSTALLMENTS, open.length) ? { kind: 'COUNT' as const, key: null } : null) ??
    at('FILL', list.find(({ label, dueDate, amount }) => dueDate === null || (label === null && amount === 0))) ??
    at('PAST', list.find(({ dueDate }) => dueDate !== null && dueDate < today)) ??
    at('ORDER', list.find(({ dueDate }, index) => index > 0 && dueDate === list[index - 1].dueDate) ?? swapped) ??
    (sumAmount(rows) === total ? null : { kind: 'SUM', key: null }) ??
    at('AMOUNT', list.find(({ amount }) => !Number.isSafeInteger(amount) || amount < 1 || amount > DAILY_LIMIT_WON)) ??
    (sameSchedule(directSchedule(open, rows) ?? [], open) ? { kind: 'SAME', key: null } : null)
  );
}

export const rowName = ({ sendLabel }: Pick<ArrangedRow, 'sendLabel'>): string => (sendLabel === null ? '새 회차' : installmentName(sendLabel));

/** 판 아래 안내. bad 는 고쳐야 할 것. SUM 은 줄 아래와 합계 줄이 말한다 */
export function directNote(problem: DirectProblem | null, name: string): { text: string; bad: boolean } | null {
  switch (problem?.kind) {
    case 'COUNT':
      return { text: `회차는 ${MAX_INSTALLMENTS}회까지예요. 더한 회차를 빼 주세요`, bad: true };
    case 'FILL':
      return { text: '새 회차의 날짜와 금액을 채워 주세요', bad: false };
    case 'PAST':
      return { text: `${name} 날짜가 지났어요. 오늘부터 골라 주세요`, bad: true };
    case 'ORDER':
      return { text: '한 날에 한 회차만 둘 수 있어요. 날짜를 다르게 골라 주세요', bad: true };
    case 'AMOUNT':
      return { text: `회차마다 1원부터 ${moneyText(DAILY_LIMIT_WON)}까지예요`, bad: true };
    case 'SAME':
      return { text: '날짜나 금액을 고치면 보낼 수 있어요', bad: false };
    default:
      return null;
  }
}

/** 합계 줄의 안 맞는 글 「8천 원 모자라요」 */
export function directGap(rows: readonly DirectRow[], total: number): string {
  const gap = sumAmount(rows) - total;
  return gap > 0 ? `${moneyText(gap)} 넘어요` : `${moneyText(-gap)} 모자라요`;
}

/** 7o a1 */
export const discardCopy: DialogCopy = { title: '고친 일정을 버릴까요?', lines: [{ text: '지금 나가면 고친 날짜와 금액이 사라져요.', strong: true }] };
/** 7o a2(서버 SCHEDULE_INVALID) */
export const directInvalidCopy: DialogCopy = { title: '이 일정으로는 보낼 수 없어요', lines: [{ text: '합계, 날짜 순서, 회차 금액을 확인해 주세요.', strong: true }, { text: '회차 하나는 1,000만 원까지예요.' }] };
/** 피그마에 없음: 고치는 사이 회차가 바뀌어 고치던 표를 지움 */
export const directChangedCopy: DialogCopy = { title: '그사이 일정이 바뀌었어요', lines: [{ text: '고치던 날짜와 금액은 지웠어요.', strong: true }, { text: '지금 일정을 보고 다시 고쳐 주세요.' }] };
