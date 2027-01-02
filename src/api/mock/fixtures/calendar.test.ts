import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildCalendar, type CalendarSource } from './calendar.ts';
import { baseInstallmentList, homeInstallmentLists, LENDER_CONTRACT_ID, MINJAE_CONTRACT_ID, MOCK_TODAY, YUNA_CONTRACT_ID } from './contract.ts';

const sources: CalendarSource[] = [
  { contractId: MINJAE_CONTRACT_ID, myRole: 'LENDER', peerName: '최민재', list: homeInstallmentLists[MINJAE_CONTRACT_ID] },
  { contractId: YUNA_CONTRACT_ID, myRole: 'BORROWER', peerName: '정유나', list: homeInstallmentLists[YUNA_CONTRACT_ID] },
  { contractId: LENDER_CONTRACT_ID, myRole: 'LENDER', peerName: '이하린', list: baseInstallmentList },
];
const build = (month: string, today = MOCK_TODAY) => buildCalendar(sources, month, today);
const brief = (month: string) => build(month).days.flatMap(({ date, items }) => items.map((item) => [date, item.peerName, item.label, item.status].join(' ')));

test('2026년 12월은 피그마 F5f 그대로: 12/6, 12/17, 12/24', () => {
  assert.deepEqual(brief('2026-12'), ['2026-12-06 최민재 3 SCHEDULED', '2026-12-17 정유나 1 SCHEDULED', '2026-12-24 최민재 4 SCHEDULED']);
  assert.deepEqual(build('2026-12').days[0].items[0].overdue, [{ installmentId: 4302, label: '2', dueDate: '2026-11-18', amount: 30_000 }]);
  assert.deepEqual(build('2026-12').days[2].items[0].overdue, []);
});

test('피그마 달의 약속, 회차 번호와 금액은 약속 목업과 같다(누르면 그 상세가 열린다)', () => {
  for (const month of ['2026-11', '2026-12']) {
    for (const item of build(month).days.flatMap((day) => day.items)) {
      const same = homeInstallmentLists[item.contractId].installments.find((one) => one.installmentId === item.installmentId);
      assert.equal(same?.label, item.label);
      assert.equal(same?.amount, item.amount);
      assert.equal(same?.status, item.status);
    }
  }
});

test('그 밖의 달은 약속 목업 회차에서, 2027년 5월은 약속 없음', () => {
  assert.deepEqual(brief('2027-03'), ['2027-03-05 이하린 2-2 SCHEDULED', '2027-03-17 최민재 3 SCHEDULED', '2027-03-18 정유나 1 SCHEDULED', '2027-03-31 이하린 3 SCHEDULED']);
  assert.deepEqual(brief('2027-02'), ['2027-02-17 최민재 2 OVERDUE', '2027-02-28 이하린 2-1 PAID']);
  assert.deepEqual(build('2027-05'), { receiveTotal: 0, repayTotal: 0, days: [] });
});

test('밀린 회차는 그 달 같은 약속의 안 갚은 첫 항목에만 붙고, 나머지는 빈 목록이다', () => {
  const march = build('2027-03').days.flatMap((day) => day.items);
  assert.deepEqual(
    march.filter((item) => item.overdue?.length !== 0).map((item) => [item.contractId, item.overdue?.map((late) => late.label)]),
    [[MINJAE_CONTRACT_ID, ['2']]],
  );
});

/** 최민재 약속의 회차 날짜와 상태를 바꿔 만든다 */
function late(rows: readonly (readonly [string, 'PAID' | 'OVERDUE' | 'SCHEDULED'])[], month: string, today: string) {
  const list = homeInstallmentLists[MINJAE_CONTRACT_ID];
  const installments = rows.map(([dueDate, status], index) => ({ ...list.installments[index], dueDate, status }));
  return buildCalendar([{ contractId: MINJAE_CONTRACT_ID, myRole: 'LENDER', peerName: '최민재', list: { ...list, installments } }], month, today);
}

test('이미 갚은 항목에는 붙이지 않는다: 그 달에 안 갚은 다음 항목에 붙는다', () => {
  const march = late([['2027-02-17', 'OVERDUE'], ['2027-03-05', 'PAID'], ['2027-03-20', 'SCHEDULED'], ['2027-03-30', 'SCHEDULED']], '2027-03', '2027-03-10');
  assert.deepEqual(march.days.map(({ date, items }) => [date, items[0].overdue?.map(({ label }) => label)]), [['2027-03-05', []], ['2027-03-20', ['1']], ['2027-03-30', []]]);
});

test('그 달 항목을 모두 갚았으면 밀린 회차는 이번 달일 때만 오늘 날짜로 오고, 합계에는 넣지 않는다', () => {
  const rows = [['2027-02-17', 'OVERDUE'], ['2027-03-05', 'PAID']] as const;
  const march = late(rows, '2027-03', '2027-03-10');
  assert.deepEqual(march.days.map(({ date, items }) => [date, items[0].label, items[0].status, items[0].overdue]), [['2027-03-05', '2', 'PAID', []], ['2027-03-10', '1', 'OVERDUE', []]]);
  assert.deepEqual([march.receiveTotal, march.repayTotal], [30_000, 0]);
  assert.deepEqual(late(rows, '2027-03', '2027-04-10').days.map(({ date }) => date), ['2027-03-05']);
});

test('이번 달에 그 약속 항목이 없으면 밀린 회차가 오늘 날짜로 온다. 다른 달에는 안 온다', () => {
  assert.deepEqual(
    build('2027-06', '2027-06-10').days.map(({ date, items }) => [date, items[0].status, items[0].label]),
    [['2027-06-10', 'OVERDUE', '2']],
  );
  assert.deepEqual(build('2027-06').days, []);
});

test('보이는 약속이 없으면 피그마 달도 비어 있다', () => {
  assert.deepEqual(buildCalendar([], '2026-12', MOCK_TODAY).days, []);
});
