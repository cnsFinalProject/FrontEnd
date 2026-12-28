// 송금 기록 F4o 의 글과 줄(API-TR-06), 피그마 1208 F4o 1258:15689(판 2024:25, 확인 중 2024:45, 다시 보냄 2024:122), 주인 진성민(4.4.11)
// 대여 송금(DISBURSE)만 보인다. 갚은 기록은 약속 상세의 회차와 영수증에서 본다(12.16 피그마 결정).
// 결과는 서버 status, returned 로만 말한다: REQUESTED, CONFIRMING 은 실패가 아니라 확인 중이고, 돌려받았다는 말은 returned 일 때만 한다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { PartyRole, TransferRecord } from '../types/index.ts';
import { moneyText } from './money.ts';
import { formatDeadline, parseDeadline } from './remaining.ts';

/** done 채운 체크, wait 노랑 점 셋, no 테두리 엑스, back 테두리 체크(돌려받음) */
export type LogStepMark = 'done' | 'wait' | 'no' | 'back';
export type LogStep = { mark: LogStepMark; title: string; sub: string | null };
export type LogTone = 'ok' | 'wait' | 'quiet';
export type LogTile = {
  key: string;
  /** 「송금」, 「다시 보낸 송금」, 「처음 보낸 송금」 */
  label: string;
  amount: string;
  /** 돈이 가지 않은 송금이면 금액에 줄을 긋는다 */
  strike: boolean;
  badge: { text: string; tone: LogTone };
  steps: LogStep[];
};
export type TransferLogView = {
  title: string;
  tiles: LogTile[];
  /** 아직 결과를 모르는 송금이 있음: 「결과가 나오면 알려 드려요」와 다시 읽기 */
  waiting: boolean;
};

const timeOf = (at: string | null): string | null => {
  const time = parseDeadline(at);
  return time === null ? null : formatDeadline(time);
};

export const isWaiting = ({ status }: Pick<TransferRecord, 'status'>): boolean => status === 'REQUESTED' || status === 'CONFIRMING';

/** 대여 송금만, 최근에 보낸 것이 위로 */
export function disburseRecords(items: readonly TransferRecord[]): TransferRecord[] {
  return items.filter((item) => item.kind === 'DISBURSE').sort((a, b) => Date.parse(b.requestedAt) - Date.parse(a.requestedAt) || b.transferId - a.transferId);
}

type Side = { mine: PartyRole; /** 「하린님」 */ call: string };

/** 나간 계좌와 들어갈 계좌를 보는 사람 말로 */
const places = ({ mine, call }: Side) => (mine === 'LENDER' ? { from: '내 주계좌', to: `${call} 주계좌` } : { from: `${call} 주계좌`, to: '내 주계좌' });

function stepsOf(record: TransferRecord, side: Side): LogStep[] {
  const { from, to } = places(side);
  const lender = side.mine === 'LENDER';
  const left: LogStep = { mark: 'done', title: `${from}에서 나갔어요`, sub: timeOf(record.withdrawnAt) };
  if (record.status === 'COMPLETED') return [left, { mark: 'done', title: `${to}에 들어${lender ? '갔' : '왔'}어요`, sub: timeOf(record.depositedAt) }];
  if (isWaiting(record)) {
    if (!record.withdrawnAt) return [{ mark: 'wait', title: '확인하고 있어요', sub: `${from}에서 나갔는지 은행 답을 기다려요` }];
    return [left, { mark: 'wait', title: '확인하고 있어요', sub: `${to}에 들어${lender ? '갔' : '왔'}는지 은행 답을 기다려요` }];
  }
  if (record.returned)
    return [left, { mark: 'no', title: `${to}에 들어${lender ? '가' : '오'}지 못했어요`, sub: null }, { mark: 'back', title: lender ? '내 주계좌로 돌려받았어요' : `${from}로 돌아갔어요`, sub: null }];
  // 실패했는데 돌려받은 표시가 없다. 나간 시각도 없으면 나가지 않은 것, 있으면 나갔다는 것까지만 말한다
  return record.withdrawnAt ? [left, { mark: 'no', title: `${to}에 들어${lender ? '가' : '오'}지 못했어요`, sub: null }] : [{ mark: 'no', title: `${from}에서 나가지 않았어요`, sub: null }];
}

function badgeOf(record: TransferRecord, lender: boolean): LogTile['badge'] {
  if (record.status === 'COMPLETED') return { text: '도착', tone: 'ok' };
  if (isWaiting(record)) return { text: '확인 중', tone: 'wait' };
  if (record.returned) return { text: lender ? '돌려받음' : '돌아감', tone: 'quiet' };
  return { text: '못 보냄', tone: 'quiet' };
}

function titleOf(record: TransferRecord, again: boolean, lender: boolean): string {
  const money = moneyText(record.amount);
  if (record.status === 'COMPLETED') return again ? `다시 보낸 ${money}이\n도착했어요` : `${money}을\n${lender ? '보냈' : '받았'}어요`;
  if (isWaiting(record)) return `${money}을\n확인하고 있어요`;
  if (record.returned) return `${money}${lender ? '을\n돌려받았어요' : '이\n들어오지 못했어요'}`;
  return `${money}${lender ? '을\n보내지 못했어요' : '이\n들어오지 못했어요'}`;
}

/** 여러 번 보냈으면 맨 위가 「다시 보낸 송금」, 맨 아래가 「처음 보낸 송금」, 사이는 「2번째 보낸 송금」 */
const labelOf = (index: number, count: number): string => {
  if (count === 1) return '송금';
  if (index === 0) return '다시 보낸 송금';
  return index === count - 1 ? '처음 보낸 송금' : `${count - index}번째 보낸 송금`;
};

export function transferLogView(items: readonly TransferRecord[], side: Side): TransferLogView {
  const records = disburseRecords(items);
  const lender = side.mine === 'LENDER';
  return {
    title: records.length === 0 ? '아직 송금한\n기록이 없어요' : titleOf(records[0], records.length > 1, lender),
    waiting: records.some(isWaiting),
    tiles: records.map((record, index) => ({
      key: String(record.transferId),
      label: labelOf(index, records.length),
      amount: moneyText(record.amount),
      strike: record.status === 'FAILED',
      badge: badgeOf(record, lender),
      steps: stepsOf(record, side),
    })),
  };
}

/** 차용증 보기(F4n) 「송금 기록 ›」 줄의 둘째 줄 「11월 19일 18:53, 30만 원」. 도착한 대여 송금이 없으면 null */
export function transferLine(items: readonly TransferRecord[] | undefined): string | null {
  const arrived = disburseRecords(items ?? []).find((item) => item.status === 'COMPLETED');
  if (!arrived) return null;
  return [timeOf(arrived.depositedAt), moneyText(arrived.amount)].filter(Boolean).join(', ');
}
