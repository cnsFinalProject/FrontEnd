// 상환 캘린더(F5f) 목업, API-TR-02 GET /me/calendar, 주인 탁유진
// 2026년 11월, 12월은 피그마 F5f 숫자 그대로(홈 F1f 의 최민재 11/6, 11/18, 12/6, 12/24, 정유나 12/17).
// 그 밖의 달은 약속 목업 회차(fixtures/contract.ts, 목업 오늘 2027-03-01)에서 만든다. 그래서 2027년 5월은 약속이 없다(e2).
// 피그마 달의 날짜는 약속 상세 목업(최민재 1/17~4/17, 정유나 3/18)과 다르다. 이름, 회차, 금액은 같다(src/api/MISSING.md).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { CalendarDay, CalendarItem, CalendarOverdue, InstallmentList, MeCalendar, PartyRole } from '../../../types/index.ts';
import { MINJAE_CONTRACT_ID, YUNA_CONTRACT_ID } from './contract.ts';

/** 캘린더에 넣을 약속 하나 */
export type CalendarSource = {
  contractId: number;
  myRole: PartyRole;
  peerName: string;
  list: InstallmentList;
};

const minjae = (installmentId: number, label: string, status: CalendarItem['status'], overdue: CalendarOverdue[] = []): CalendarItem => ({
  contractId: MINJAE_CONTRACT_ID,
  installmentId,
  label,
  direction: 'RECEIVE',
  amount: 30_000,
  status,
  peerName: '최민재',
  overdue,
});

/** 피그마 F5f 의 두 달. 밀린 2회차는 12월에 안 갚은 첫 최민재 항목(3회차)에 붙는다 */
const FIGMA_MONTHS: Readonly<Record<string, CalendarDay[]>> = {
  '2026-11': [
    { date: '2026-11-06', items: [minjae(4301, '1', 'PAID')] },
    { date: '2026-11-18', items: [minjae(4302, '2', 'OVERDUE')] },
  ],
  '2026-12': [
    { date: '2026-12-06', items: [minjae(4303, '3', 'SCHEDULED', [{ installmentId: 4302, label: '2', dueDate: '2026-11-18', amount: 30_000 }])] },
    {
      date: '2026-12-17',
      items: [{ contractId: YUNA_CONTRACT_ID, installmentId: 4401, label: '1', direction: 'REPAY', amount: 50_000, status: 'SCHEDULED', peerName: '정유나', overdue: [] }],
    },
    { date: '2026-12-24', items: [minjae(4304, '4', 'SCHEDULED')] },
  ],
};

/** 합계는 그 달이 상환일인 회차(items)만. 오늘 날짜로 준 밀린 회차는 넣지 않는다 */
function withTotals(days: CalendarDay[], items = days.flatMap((day) => day.items)): MeCalendar {
  const total = (direction: CalendarItem['direction']) => items.filter((item) => item.direction === direction).reduce((sum, item) => sum + item.amount, 0);
  return { receiveTotal: total('RECEIVE'), repayTotal: total('REPAY'), days };
}

/**
 * 한 달 캘린더. 명세 규칙(v0.6.96): 그 달보다 먼저 밀린 회차는 그 달 같은 계약의 안 갚은 첫 항목에 overdue 로 붙이고(없으면 []),
 * 이번 달인데 그 계약에 안 갚은 항목이 없으면 오늘 날짜에 OVERDUE 항목으로 준다. 이번 달이 아니면 따로 주지 않는다
 */
export function buildCalendar(sources: readonly CalendarSource[], month: string, today: string): MeCalendar {
  const figma = FIGMA_MONTHS[month];
  if (figma) {
    const shown = new Set(sources.map((source) => source.contractId));
    return withTotals(figma.map((day) => ({ ...day, items: day.items.filter((item) => shown.has(item.contractId)) })).filter((day) => day.items.length > 0));
  }
  const byDate = new Map<string, CalendarItem[]>();
  const due: CalendarItem[] = [];
  const put = (date: string, item: CalendarItem) => byDate.set(date, [...(byDate.get(date) ?? []), item]);
  for (const { contractId, myRole, peerName, list } of sources) {
    const live = list.installments.filter((item) => item.status !== 'SUPERSEDED').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const inMonth = live.filter((item) => item.dueDate.startsWith(`${month}-`));
    const late = live.filter((item) => item.status === 'OVERDUE' && item.dueDate < `${month}-01`);
    const toItem = ({ installmentId, label, amount, status }: (typeof live)[number]): CalendarItem => ({
      contractId,
      installmentId,
      label,
      direction: myRole === 'LENDER' ? 'RECEIVE' : 'REPAY',
      amount,
      status: status as CalendarItem['status'],
      peerName,
      overdue: [],
    });
    const firstUnpaid = inMonth.find((item) => item.status !== 'PAID');
    for (const one of inMonth) {
      const item = toItem(one);
      if (one === firstUnpaid) item.overdue = late.map(({ installmentId, label, dueDate, amount }) => ({ installmentId, label, dueDate, amount }));
      due.push(item);
      put(one.dueDate, item);
    }
    if (!firstUnpaid && today.startsWith(`${month}-`)) for (const item of late) put(today, toItem(item));
  }
  return withTotals([...byDate].map(([date, items]) => ({ date, items })).sort((a, b) => a.date.localeCompare(b.date)), due);
}
