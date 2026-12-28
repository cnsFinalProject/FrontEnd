// 송금 기록(API-TR-06) 목업, 주인 진성민(4.4.11 F4o)
// 송금 목업(4021~)은 fundStory.ts 의 송금 기록 그대로, 상환 중인 다른 약속은 도착한 송금 하나를 회차의 disbursedAt 으로 만든다.
// 주소 값 devState 로 피그마 값(11월 19일 18:52)과 예외 모습을 연다: done, confirming, resent, returned, failed, empty.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail, InstallmentList, TransferRecord, TransferRecordList } from '../../../types/index.ts';
import { transferRecordsOf } from './fundStory.ts';

export const TRANSFER_LOG_SCENARIOS = ['done', 'confirming', 'resent', 'returned', 'failed', 'empty'] as const;
export type TransferLogScenario = (typeof TRANSFER_LOG_SCENARIOS)[number];

let scenario: TransferLogScenario | null = null;

/** 모르는 값이면 상황 없음(약속 목업 그대로) */
export function setTransferLogScenario(value: string | undefined): void {
  scenario = TRANSFER_LOG_SCENARIOS.find((item) => item === value) ?? null;
}

const LEFT_AT = '2026-11-19T09:52:00Z';
const ARRIVED_AT = '2026-11-19T09:53:00Z';
const FIRST_AT = '2026-11-19T09:50:00Z';

export function mockTransferLog(detail: ContractDetail, list: InstallmentList | null, now = Date.now()): TransferRecordList {
  const lender = detail.myRole === 'LENDER';
  const peerLabel = `${detail.peer?.name ?? '상대'}님 주계좌`;
  const labels = { fromLabel: lender ? '내 주계좌' : peerLabel, toLabel: lender ? peerLabel : '내 주계좌' };
  const amount = list?.principal || detail.latestOffer?.terms.amount || 300_000;
  const record = (transferId: number, patch: Partial<TransferRecord>): TransferRecord => ({
    transferId,
    transferNo: `T-20261119-${String(transferId).slice(-4)}`,
    kind: 'DISBURSE',
    amount,
    status: 'COMPLETED',
    requestedAt: LEFT_AT,
    withdrawnAt: LEFT_AT,
    depositedAt: ARRIVED_AT,
    ...labels,
    returned: false,
    ...patch,
  });
  const returned = record(90192, { status: 'FAILED', returned: true, requestedAt: FIRST_AT, withdrawnAt: FIRST_AT, depositedAt: null });
  if (scenario === 'empty') return { items: [] };
  if (scenario === 'done') return { items: [record(90193, {})] };
  if (scenario === 'confirming') return { items: [record(90193, { status: 'CONFIRMING', depositedAt: null })] };
  if (scenario === 'resent') return { items: [record(90193, {}), returned] };
  if (scenario === 'returned') return { items: [returned] };
  if (scenario === 'failed') return { items: [record(90193, { status: 'FAILED', withdrawnAt: null, depositedAt: null })] };
  const sent = transferRecordsOf(detail.contractId, now);
  if (sent.length > 0) return { items: sent.map((item) => ({ ...item, ...labels })) };
  if (!list?.disbursedAt) return { items: [] };
  const left = new Date(Date.parse(list.disbursedAt) - 60_000).toISOString();
  return { items: [record(90193, { requestedAt: left, withdrawnAt: left, depositedAt: list.disbursedAt })] };
}
