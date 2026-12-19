import assert from 'node:assert/strict';
import { test } from 'node:test';

import { advanceSection, emptyView, followArrival } from '../../../shared/arrival.ts';
import {
  scanAccount,
  CONNECT_TTL_MS,
  cameraPermissionView,
  holdsBeforeFirstRead,
  SAME_VALUE_IGNORE_MS,
  SCAN_REFETCH_MS,
  scanArrivalBetween,
  scanDecision,
  scanRefetchInterval,
  scanStage,
  type ScanArrival,
  type ScanSection,
} from './scanStage.ts';

const borrower = { method: 'QR' as const, myRole: 'BORROWER' as const, endReason: null, endedByRole: null };

test('찍는 쪽 연결 단계 상태 → 구역', () => {
  assert.deepEqual(scanStage({ ...borrower, status: 'PEER_JOINED', myAction: 'CONFIRM_PEER' }), { kind: 'section', section: 's2' });
  assert.deepEqual(scanStage({ ...borrower, status: 'PEER_CONFIRMED', myAction: 'WAIT_PEER' }), { kind: 'section', section: 's3' });
  assert.deepEqual(scanStage({ ...borrower, status: 'NEGOTIATING', myAction: 'PROPOSE' }), { kind: 'section', section: 's4' });
  // 이미 조건을 보냈으면(다른 기기 등) 약속 상세
  assert.deepEqual(scanStage({ ...borrower, status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), { kind: 'elsewhere' });
  assert.deepEqual(scanStage({ ...borrower, status: 'SIGNING', myAction: 'SIGN' }), { kind: 'elsewhere' });
  // 찍는 쪽에 WAITING_PEER 는 오지 않지만 오면 약속 상세
  assert.deepEqual(scanStage({ ...borrower, status: 'WAITING_PEER', myAction: 'WAIT_PEER' }), { kind: 'elsewhere' });
});

test('끝난 연결: 상대가 끝냄 a3(이유별), 내가 끝냄 F2e, 시간 지남 F2e, 다른 이유 약속 상세', () => {
  const cancelled = { ...borrower, status: 'CANCELLED' as const, myAction: 'NONE' as const };
  assert.deepEqual(scanStage({ ...cancelled, endReason: 'CONNECT_REJECTED', endedByRole: 'LENDER' }), {
    kind: 'peerEnded',
    reason: 'CONNECT_REJECTED',
  });
  assert.deepEqual(scanStage({ ...cancelled, endReason: 'CONNECT_CANCELLED', endedByRole: 'LENDER' }), {
    kind: 'peerEnded',
    reason: 'CONNECT_CANCELLED',
  });
  assert.deepEqual(scanStage({ ...cancelled, endReason: 'CONNECT_REJECTED', endedByRole: 'BORROWER' }), {
    kind: 'ended',
    reason: 'CONNECT_REJECTED',
    by: 'ME',
  });
  assert.deepEqual(scanStage({ ...cancelled, endReason: 'CONNECT_CANCELLED', endedByRole: 'BORROWER' }), {
    kind: 'ended',
    reason: 'CONNECT_CANCELLED',
    by: 'ME',
  });
  // 끝낸 사람을 모르면 내가 끝낸 것으로(상대가 끝냈다고 잘못 알리지 않게)
  assert.deepEqual(scanStage({ ...cancelled, endReason: 'CONNECT_CANCELLED', endedByRole: null }), {
    kind: 'ended',
    reason: 'CONNECT_CANCELLED',
    by: 'ME',
  });
  // 찍은 뒤 만료: v0.6.30 expiresAt 이 PEER_JOINED, PEER_CONFIRMED 에도 값이 있어 올 수 있다. 보는 도중이어도 F2e s3(notConnectedView goesToNotConnected)
  assert.deepEqual(scanStage({ ...cancelled, endReason: 'CONNECT_EXPIRED' }), { kind: 'ended', reason: 'CONNECT_EXPIRED', by: null });
  assert.deepEqual(scanStage({ ...cancelled, endReason: 'UNSENT_24H' }), { kind: 'elsewhere' });
});

test('찍은 빌리는 사람 계약이 아니면 맞는 흐름으로', () => {
  // 띄운 쪽(빌려주는 사람) 번호: 연결 단계면 F2a, 지났으면 약속 상세
  assert.deepEqual(scanStage({ ...borrower, myRole: 'LENDER', status: 'WAITING_PEER', myAction: 'WAIT_PEER' }), {
    kind: 'otherFlow',
    to: 'qr',
  });
  assert.deepEqual(scanStage({ ...borrower, myRole: 'LENDER', status: 'PEER_CONFIRMED', myAction: 'CONFIRM_PEER' }), {
    kind: 'otherFlow',
    to: 'qr',
  });
  assert.deepEqual(scanStage({ ...borrower, myRole: 'LENDER', status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), {
    kind: 'otherFlow',
    to: 'contract',
  });
  // 초대는 연결 단계면 초대 화면(F2b 가 보낸 초대인지 받은 초대인지 고름), 지났으면 약속 상세
  assert.deepEqual(scanStage({ ...borrower, method: 'INVITE', status: 'WAITING_PEER', myAction: 'CONFIRM_PEER' }), {
    kind: 'otherFlow',
    to: 'invite',
  });
  assert.deepEqual(scanStage({ ...borrower, method: 'INVITE', status: 'NEGOTIATING', myAction: 'PROPOSE' }), {
    kind: 'otherFlow',
    to: 'contract',
  });
});

test('다시 읽기 간격: 확인 중 3초, 연결됨과 끝남은 멈춤', () => {
  assert.equal(scanRefetchInterval(undefined), SCAN_REFETCH_MS);
  assert.equal(scanRefetchInterval({ status: 'PEER_JOINED' }), SCAN_REFETCH_MS);
  assert.equal(scanRefetchInterval({ status: 'PEER_CONFIRMED' }), SCAN_REFETCH_MS);
  assert.equal(scanRefetchInterval({ status: 'NEGOTIATING' }), false);
  assert.equal(scanRefetchInterval({ status: 'CANCELLED' }), false);
});

test('도착 띠: 찍은 직후(s1 → s2), 도윤님 맞아요(s3 → s4)만', () => {
  assert.equal(scanArrivalBetween('s1', 's2'), 'scanned');
  assert.equal(scanArrivalBetween('s1', 's3'), 'scanned');
  assert.equal(scanArrivalBetween('s3', 's4'), 'peerConfirmed');
  // 내가 누른 맞아요는 바로
  assert.equal(scanArrivalBetween('s2', 's3'), null);
  assert.equal(scanArrivalBetween('s4', 's3'), null);
  assert.equal(scanArrivalBetween('s2', 's2'), null);

  // 찍으면 s1 을 둔 채 띠, 넘기면 s2. 새로고침(처음 읽음)은 띠 없이 바로
  const start = followArrival<ScanSection, ScanArrival>(emptyView(), 's1', 0, scanArrivalBetween);
  const scanned = followArrival(start, 's2', 1_000, scanArrivalBetween);
  assert.deepEqual(scanned, { shown: 's1', arrival: { kind: 'scanned', at: 1_000 }, seen: 's2' });
  assert.deepEqual(advanceSection(scanned), { shown: 's2', arrival: null, seen: 's2' });
  assert.deepEqual(followArrival<ScanSection, ScanArrival>(emptyView(), 's3', 0, scanArrivalBetween), {
    shown: 's3',
    arrival: null,
    seen: 's3',
  });
});

test('찍기 잠금: 빈 값과 쓸 수 없는 값은 버리고, 방금 보낸 값과 같으면 2초 동안 무시, 다른 값은 보냄', () => {
  assert.deepEqual(scanDecision('', null, 0), { send: false });
  assert.deepEqual(scanDecision('   ', null, 0), { send: false });
  assert.deepEqual(scanDecision(undefined, null, 0), { send: false });
  assert.deepEqual(scanDecision(' abc ', null, 0), { send: true, value: 'abc' });
  const last = { value: 'abc', at: 10_000 };
  assert.deepEqual(scanDecision('abc', last, 10_000 + SAME_VALUE_IGNORE_MS - 1), { send: false });
  assert.deepEqual(scanDecision('abc', last, 10_000 + SAME_VALUE_IGNORE_MS), { send: true, value: 'abc' });
  assert.deepEqual(scanDecision('xyz', last, 10_001), { send: true, value: 'xyz' });
  // 쓸 수 없다고 답을 받은 값(a1)은 시간이 지나도 다시 보내지 않는다
  assert.deepEqual(scanDecision('abc', last, 99_000, new Set(['abc'])), { send: false });
  assert.deepEqual(scanDecision('xyz', last, 99_000, new Set(['abc'])), { send: true, value: 'xyz' });
});

test('찍은 뒤 첫 상세를 못 읽은 동안 붙잡기: 찍기 응답을 받은 때(폰 시각)부터 3분 안, 이 기기에서 찍었을 때만', () => {
  const at = Date.parse('2027-02-19T09:40:00Z');
  const base = { contractId: 5001, hasDetail: false, notFound: false, scannedAt: at, now: at + 1_000 };
  // 읽는 중이거나 첫 읽기 실패: 붙잡음(떠나면 계약 번호를 잃음)
  assert.equal(holdsBeforeFirstRead(base), true);
  assert.equal(holdsBeforeFirstRead({ ...base, now: at + CONNECT_TTL_MS - 1 }), true);
  // 3분이 지나면 연결은 이미 끝났으므로 놓아 줌(갇히지 않게)
  assert.equal(holdsBeforeFirstRead({ ...base, now: at + CONNECT_TTL_MS }), false);
  // 상세를 읽었으면 구역 규칙(a4)이 받음, 없는 약속이면 붙잡지 않음
  assert.equal(holdsBeforeFirstRead({ ...base, hasDetail: true }), false);
  assert.equal(holdsBeforeFirstRead({ ...base, notFound: true }), false);
  // 이 기기에서 찍지 않음(주소로 연 경우), 계약 번호 없음(s1)
  assert.equal(holdsBeforeFirstRead({ ...base, scannedAt: null }), false);
  assert.equal(holdsBeforeFirstRead({ ...base, scannedAt: undefined }), false);
  assert.equal(holdsBeforeFirstRead({ ...base, contractId: undefined }), false);
});

test('붙잡기는 폰 시각끼리 잰다: 서버 joinedAt 이 폰보다 몇 분 늦어도(폰 시계가 빠름) 받은 직후에는 붙잡음', () => {
  // 폰 시계가 서버보다 5분 빠름: 서버 joinedAt 09:40 에 응답을 받은 폰 시각은 09:45. 받은 직후(1초 뒤)는 붙잡아야 한다
  const serverJoined = Date.parse('2027-02-19T09:40:00Z');
  const phoneReceived = serverJoined + 5 * 60_000;
  const input = { contractId: 5001, hasDetail: false, notFound: false, scannedAt: phoneReceived, now: phoneReceived + 1_000 };
  assert.equal(holdsBeforeFirstRead(input), true);
  // 받은 때부터 3분이 지나면 놓아 줌
  assert.equal(holdsBeforeFirstRead({ ...input, now: phoneReceived + CONNECT_TTL_MS }), false);
});

test('카메라 권한 판: 묻기 전 undetermined 는 카메라 칸, 한 번 물은 뒤의 undetermined(웹 창 닫기)는 「카메라 허용하기」', () => {
  const undetermined = { granted: false, status: 'undetermined', canAskAgain: true };
  // 권한을 읽는 중, 허용됨
  assert.equal(cameraPermissionView(null, false, false), 'camera');
  assert.equal(cameraPermissionView({ granted: true, status: 'granted', canAskAgain: true }, true, true), 'camera');
  // 아직 묻지 않음: 카메라 칸(화면이 한 번 바로 묻는다)
  assert.equal(cameraPermissionView(undetermined, false, true), 'camera');
  // 웹에서 권한 창을 닫음(다시 undetermined), Firefox(늘 undetermined): 빈 칸 대신 「카메라 허용하기」
  assert.equal(cameraPermissionView(undetermined, true, true), 'ask');
  assert.equal(cameraPermissionView(undetermined, true, false), 'ask');
  // 거절: 다시 물을 수 있으면 허용하기, 못 물으면 설정 열기, 웹은 늘 허용하기
  assert.equal(cameraPermissionView({ granted: false, status: 'denied', canAskAgain: true }, true, false), 'ask');
  assert.equal(cameraPermissionView({ granted: false, status: 'denied', canAskAgain: false }, true, false), 'settings');
  assert.equal(cameraPermissionView({ granted: false, status: 'denied', canAskAgain: false }, false, true), 'ask');
});

test('s2 내 주계좌: 찍은 뒤 바꾼 주계좌가 보이고, 내 정보를 못 읽었으면 찍기 응답', () => {
  const account = (accountRef: string, maskedNumber: string) => ({ accountRef, bankCode: '088', bankName: '모의은행', productName: '모의은행 입출금', maskedNumber });
  const old = account('acc-1', '110-***-***730');
  const changed = account('acc-2', '3021-**-77104');
  const scanned = { myPrimaryAccount: old };
  assert.equal(scanAccount({ primaryAccount: changed }, scanned), changed);
  assert.equal(scanAccount(undefined, scanned), old);
  // 앱을 새로 열어 찍기 응답이 없을 때
  assert.equal(scanAccount({ primaryAccount: changed }, null), changed);
  assert.equal(scanAccount(undefined, null), null);
  // 내 정보가 주계좌 없음이라고 하면 옛 계좌를 보이지 않는다
  assert.equal(scanAccount({ primaryAccount: null }, scanned), null);
});
