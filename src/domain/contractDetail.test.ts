import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  baseInstallmentList,
  confirmingRepayment,
  MOCK_TODAY,
  postponeRequest,
  postponeRequestFor,
  storyDueDate,
} from '../api/mock/fixtures/contract.ts';
import { documentLists, receiptDocuments } from '../api/mock/fixtures/document.ts';
import type { ChangeRequest, DocumentItem, Installment, InstallmentList } from '../types/index.ts';
import {
  borrowerFooterReasons,
  changeBlockReason,
  changeQuotaText,
  changeTile,
  confirmingTile,
  contractDocumentNote,
  currentContractDocument,
  detailBars,
  detailCard,
  detailElsewhere,
  detailHeadline,
  isPayDayToday,
  ledgerRows,
  livePdfUrl,
  PDF_URL_MARGIN_MS,
  PDF_URL_TTL_MS,
  nextDue,
  paidCountText,
  peerCall,
  peerMemories,
  receiptBubble,
  receiptContractNote,
  receiptOf,
  receiptView,
  readyPdfUrl,
  isOneShot,
  repayBlockReason,
  repayButtonText,
  repayLateNote,
} from './contractDetail.ts';
import { installmentBarNotes } from './moneyIn.ts';

const withSecondPart = (patch: Partial<Installment>, extra: Partial<InstallmentList> = {}): InstallmentList => ({
  ...baseInstallmentList,
  ...extra,
  installments: baseInstallmentList.installments.map((item) => (item.label === '2-2' ? { ...item, ...patch } : item)),
});
const overdueList = withSecondPart({ status: 'OVERDUE', dueDate: '2027-02-28', overdueDays: 1 });

test('회차 원장 빌려준 사람: 「1/31 다 받음」, 이번 차례만 요일, 영수증 있는 낸 회차만 「영수증 ›」', () => {
  const rows = ledgerRows(baseInstallmentList, 'lender');
  assert.deepEqual(
    rows.map((row) => [row.name, row.amount, row.date + row.tail, row.badge]),
    [
      ['1회차', '10만원', '1/31 다 받음', 'receipt'],
      ['2-1회차', '7만원', '2/28 다 받음', 'receipt'],
      ['2-2회차', '3만원', '3/5(금)', 'current'],
      ['3회차', '10만원', '3/31', 'planned'],
    ],
  );
  assert.equal(rows[2].accessibilityLabel, '2-2회차 3만원, 3/5(금), 이번 차례');
});

test('회차 원장 빌린 사람: 모든 날짜에 요일, 「1/31(일)에 다 갚음」', () => {
  const rows = ledgerRows(baseInstallmentList, 'borrower');
  assert.equal(rows[0].date + rows[0].tail, '1/31(일)에 다 갚음');
  assert.equal(rows[3].date, '3/31(수)');
});

test('연체: 그 회차는 「2/28 지남」에 배지 없음, 이번 차례를 따로 두지 않아 다음 회차는 「예정」', () => {
  const rows = ledgerRows(overdueList, 'lender');
  assert.deepEqual([rows[2].state, rows[2].date + rows[2].tail, rows[2].late, rows[2].badge], ['overdue', '2/28 지남', true, null]);
  assert.equal(rows[3].badge, 'planned');
  // 빌린 사람도 원장 날짜가 빨강(12.20 F6g b2 2339:1295, 「지남」은 회색)
  assert.deepEqual([ledgerRows(overdueList, 'borrower')[2].late, ledgerRows(overdueList, 'borrower')[2].tail], [true, ' 지남']);
  assert.deepEqual(
    detailBars(overdueList.installments).map((bar) => bar.state),
    ['paid', 'paid', 'overdue', 'future'],
  );
});

test('갚기 확인 중: 그 회차 배지는 「확인 중」, 끝난 송금(완료, 실패)은 보지 않는다', () => {
  const pending = withSecondPart({}, { pendingRepayment: confirmingRepayment });
  assert.equal(ledgerRows(pending, 'borrower')[2].badge, 'confirming');
  const done = withSecondPart({}, { pendingRepayment: { ...confirmingRepayment, status: 'FAILED' } });
  assert.equal(ledgerRows(done, 'borrower')[2].badge, 'current');
  assert.equal(confirmingTile(done, 'borrower', '박도윤'), null);
  assert.deepEqual(confirmingTile(pending, 'lender', '이하린')?.title, '하린님이 보낸 3만원을\n은행이 확인하고 있어요');
  assert.deepEqual(confirmingTile(pending, 'borrower', '박도윤')?.title, '2-2회차 3만원 갚기를\n확인하고 있어요');
});

test('대체된 회차는 빼고 회차 순서로 줄 세운다', () => {
  const list: InstallmentList = {
    ...baseInstallmentList,
    installments: [
      ...baseInstallmentList.installments.slice().reverse(),
      { ...baseInstallmentList.installments[0], installmentId: 4202, label: '2', status: 'SUPERSEDED' },
    ],
  };
  assert.deepEqual(
    ledgerRows(list, 'lender').map((row) => row.label),
    ['1', '2-1', '2-2', '3'],
  );
});

test('다음 회차 타일: 이번 차례 3/5(금) 3만원, 오늘이면 「 오늘」, 연체면 「 지남」', () => {
  const next = nextDue(baseInstallmentList.installments, MOCK_TODAY);
  assert.deepEqual([next?.name, next?.date, next?.amount, next?.tail], ['2-2회차', '3/5(금)', '3만원', '']);
  assert.equal(nextDue(withSecondPart({ dueDate: MOCK_TODAY }).installments, MOCK_TODAY)?.tail, ' 오늘');
  assert.equal(nextDue(overdueList.installments, MOCK_TODAY)?.tail, ' 지남');
});

test('약속 카드와 머리 말풍선: 평소 D-4, 연체면 큰 알약 「연체 | 1일」과 한 칸 「상환 중」', () => {
  const card = detailCard(baseInstallmentList, 'lender', MOCK_TODAY);
  assert.deepEqual([card.total, card.remaining, card.paidNote, card.overduePill], ['총 받을 돈 30만원', '13만원', '17만원 받았어요', null]);
  assert.deepEqual(card.smallPill, { kind: 'status', pill: { tone: 'repaying', front: '상환 중', back: 'D-4' } });
  const late = detailCard(overdueList, 'borrower', MOCK_TODAY);
  assert.deepEqual(late.overduePill, { tone: 'overdue', front: '연체', back: '1일' });
  assert.deepEqual(late.smallPill, { kind: 'status', pill: { tone: 'repaying', front: '상환 중', back: null } });
  assert.equal(detailHeadline(baseInstallmentList, 'lender', MOCK_TODAY), '받을 돈이\n13만원 남았어요');
  assert.equal(detailHeadline(overdueList, 'lender', MOCK_TODAY), '2-2회차 3만원이\n하루 늦어지고 있어요');
  assert.equal(detailHeadline(overdueList, 'borrower', MOCK_TODAY), '2-2회차 3만원이\n1일 늦었어요');
  const today = detailCard(withSecondPart({ dueDate: MOCK_TODAY, payable: true }), 'borrower', MOCK_TODAY);
  assert.deepEqual(today.smallPill, { kind: 'today', text: '오늘 갚아요' });
});

test('약속 카드 알약 옆 글: 빌려준 사람은 받은 돈, 빌린 사람은 「4번 중 2번 냈어요」(F6a s1 2308:73, 대체된 회차와 확인 중 회차는 세지 않음)', () => {
  assert.equal(detailCard(baseInstallmentList, 'lender', MOCK_TODAY).paidNote, '17만원 받았어요');
  assert.equal(detailCard(baseInstallmentList, 'borrower', MOCK_TODAY).paidNote, '4번 중 2번 냈어요');
  assert.equal(
    paidCountText([
      { label: '1', status: 'PAID' },
      { label: '2', status: 'SUPERSEDED' },
      { label: '2-1', status: 'SCHEDULED' },
      { label: '2-2', status: 'SCHEDULED' },
    ]),
    '3번 중 1번 냈어요',
  );
  assert.equal(paidCountText([{ label: '1', status: 'PAID' }, { label: '2', status: 'OVERDUE' }, { label: '3', status: 'SCHEDULED' }]), '3번 중 1번 냈어요');
});

test('빌린 사람의 갚는 날 당일 말풍선(F6a s1 2308:43 「오늘은 2-2회차⏎3만원 갚는 날이에요」), 빌려준 사람과 결과 모르는 갚기는 그대로', () => {
  const dueToday = withSecondPart({ dueDate: MOCK_TODAY, payable: true });
  // 이날 머리 수달은 돈 건네는 수달(2308:135)
  assert.equal(isPayDayToday(dueToday, 'borrower', MOCK_TODAY), true);
  assert.equal(isPayDayToday(dueToday, 'lender', MOCK_TODAY), false);
  assert.equal(isPayDayToday({ ...dueToday, pendingRepayment: confirmingRepayment }, 'borrower', MOCK_TODAY), false);
  assert.equal(isPayDayToday(baseInstallmentList, 'borrower', MOCK_TODAY), false);
  assert.equal(detailHeadline(dueToday, 'borrower', MOCK_TODAY), '오늘은 2-2회차\n3만원 갚는 날이에요');
  assert.equal(detailHeadline(dueToday, 'lender', MOCK_TODAY), '받을 돈이\n13만원 남았어요');
  assert.equal(detailHeadline({ ...dueToday, pendingRepayment: confirmingRepayment }, 'borrower', MOCK_TODAY), '갚을 돈이\n13만원 남았어요');
  assert.equal(detailHeadline(baseInstallmentList, 'borrower', MOCK_TODAY), '갚을 돈이\n13만원 남았어요');
});

test('변경 요청 타일: 내가 보낸 요청은 답 기한, 받은 요청은 답할 곳으로', () => {
  const mine = changeTile(postponeRequest, 'borrower', '박도윤');
  assert.equal(mine?.title, '2-2회차 3/5 → 3/12');
  assert.deepEqual([mine?.body, mine?.note], ['도윤님 답을 기다리고 있어요', '3/2 10:00까지 답이 없으면 원래 약속 그대로예요']);
  assert.equal(mine?.link?.to, 'sentChange');
  const received = changeTile(postponeRequest, 'lender', '이하린');
  assert.deepEqual(received?.link, { text: '받은 요청 보기 ›', to: 'receivedChange', requestId: postponeRequest.changeId });
  assert.equal(changeTile({ ...postponeRequest, status: 'REJECTED' } as ChangeRequest, 'lender', '이하린'), null);
  const accepted = changeTile({ ...postponeRequest, status: 'ACCEPTED' } as ChangeRequest, 'borrower', '박도윤');
  assert.deepEqual([accepted?.body, accepted?.note], ['수락했어요, 이제 서명만 남았어요', null]);
  // 받은 요청에 수락하고 서명까지 했으면 두 역할 모두 7m 과 같은 말
  const answered = { ...postponeRequest, status: 'ACCEPTED' } as ChangeRequest;
  assert.equal(changeTile(answered, 'lender', '이하린', true)?.body, '수락하고 서명했어요');
  assert.equal(changeTile(answered, 'lender', '이하린', false)?.body, '수락했어요, 이제 서명만 남았어요');
  assert.equal(changeTile({ ...answered, requesterRole: 'LENDER' }, 'borrower', '박도윤', true)?.body, '수락하고 서명했어요');
  // 내가 보낸 요청은 서명 여부와 상관없이 그대로
  assert.equal(changeTile(answered, 'borrower', '박도윤', true)?.body, '수락했어요, 이제 서명만 남았어요');
});

test('변경 요청 타일 「바꾸기 전」 날짜는 회차 원장과 같다(오늘 갚는 날, 갚기 확인 중, 연체를 같이 켰을 때)', () => {
  for (const due of ['today', 'overdue'] as const) {
    const before = postponeRequestFor(due).before.find((item) => item.label === '2-2');
    assert.equal(before?.dueDate, storyDueDate(due));
  }
  assert.equal(changeTile(postponeRequestFor('today'), 'borrower', '박도윤')?.title, '2-2회차 3/1 → 3/12');
  assert.equal(changeTile(postponeRequestFor('overdue'), 'borrower', '박도윤')?.title, '2-2회차 2/28 → 3/12');
  assert.equal(changeTile(postponeRequestFor('none'), 'borrower', '박도윤')?.title, '2-2회차 3/5 → 3/12');
});

test('기억한 답은 이 약속 상대(빌려준 사람)의 답과 나 자신에 대한 답(이름 null), 상대 이름을 모르면 가르지 않는다', () => {
  const memories = [
    { memoryId: 501, lenderName: '박도윤', value: '매달 5일 월급' },
    { memoryId: 502, lenderName: '최민재', value: '매달 10일 용돈' },
    { memoryId: 503, lenderName: null, value: '3/5' },
  ];
  assert.deepEqual(
    peerMemories(memories, '박도윤').map((memory) => memory.memoryId),
    [501, 503],
  );
  assert.deepEqual(peerMemories(memories, '정유나'), [memories[2]]);
  assert.equal(peerMemories(memories, null).length, 3);
});

test('버튼 막는 이유: 확인 중 > 열린 요청 > 횟수 다 씀. 갚기는 서버 payable 만 보고 상환일 전에만 안내 글', () => {
  const limits = { changesUsed: 1, changesMax: 3 };
  const base = { role: 'lender' as const, peerName: '이하린', confirming: false, change: null, limits };
  assert.equal(changeBlockReason(base), null);
  assert.equal(changeBlockReason({ ...base, confirming: true }), '확인이 끝나면 일정을 바꿀 수 있어요');
  assert.equal(changeBlockReason({ ...base, change: { ...postponeRequest, requesterRole: 'LENDER' } }), '하린님이 답하면 다시 보낼 수 있어요');
  assert.equal(changeBlockReason({ ...base, role: 'borrower', peerName: '박도윤', change: postponeRequest }), '도윤님이 답하면 다시 요청할 수 있어요');
  assert.equal(changeBlockReason({ ...base, change: postponeRequest }), '받은 요청에 먼저 답해 주세요');
  assert.equal(changeBlockReason({ ...base, limits: { changesUsed: 3, changesMax: 3 } }), '일정은 약속마다 3번까지 바꿀 수 있어요');
  assert.equal(changeQuotaText(limits), '2번 (약속마다 3번까지)');
  assert.deepEqual(borrowerFooterReasons({ confirming: true, repay: null, change: '확인이 끝나면 일정을 바꿀 수 있어요' }), {
    kind: 'one',
    text: '확인이 끝나면 다시 갚거나 일정을 바꿀 수 있어요',
  });
  assert.deepEqual(borrowerFooterReasons({ confirming: false, repay: '3/5(금)부터 갚을 수 있어요', change: null }), {
    kind: 'each',
    repay: '3/5(금)부터 갚을 수 있어요',
    change: null,
    note: null,
  });

  const next = nextDue(baseInstallmentList.installments, MOCK_TODAY);
  assert.equal(repayBlockReason(next, MOCK_TODAY), '3/5(금)부터 갚을 수 있어요');
  assert.equal(repayBlockReason(next && { ...next, payable: true }, MOCK_TODAY), null);
  // 기한이 왔어도 서버가 막으면(결과 모르는 갚기 등) 날짜 안내는 하지 않는다
  assert.equal(repayBlockReason(next && { ...next, dueDate: MOCK_TODAY }, MOCK_TODAY), null);
});

test('차용증: 대체되지 않은 가장 높은 판, 설명은 변경 종류로', () => {
  const doc = (version: number, superseded: boolean, changeType: DocumentItem['changeType'], signedAt: string | null = '2027-01-01T00:00:00Z'): DocumentItem => ({
    documentId: version,
    docNo: `L-${version}`,
    verifyCode: null,
    signedAt,
    kind: 'SIGNED',
    version,
    changeId: null,
    changeType,
    superseded,
    installmentLabel: null,
    status: 'READY',
    createdAt: '2027-01-01T00:00:00Z',
  });
  const current = currentContractDocument([doc(1, true, null), doc(2, false, 'SPLIT')]);
  assert.equal(current?.docNo, 'L-2');
  assert.equal(contractDocumentNote(current), '회차를 나눈 새 차용증');
  assert.equal(contractDocumentNote(doc(1, false, null)), '두 사람이 서명했어요');
  assert.equal(contractDocumentNote(doc(3, false, 'POSTPONE')), '날짜를 미룬 새 차용증');
  assert.equal(currentContractDocument([]), null);
  // 수락했지만 서명 전인 새 차용증은 아직 효력이 없다(F-CTR-28)
  assert.equal(currentContractDocument([doc(1, true, null), doc(2, false, 'SPLIT'), doc(3, false, 'POSTPONE', null)])?.docNo, 'L-2');
  assert.equal(currentContractDocument([doc(1, false, null, null)]), null);
  // 서버가 빈 칸을 아예 빼고 보내도 같다
  const { signedAt: _none, ...unsigned } = doc(3, false, 'POSTPONE');
  assert.equal(currentContractDocument([doc(2, false, 'SPLIT'), unsigned as DocumentItem])?.docNo, 'L-2');
});

test('부름말: 성을 빼고 「님」, 이름이 없으면 「상대방」', () => {
  assert.equal(peerCall('이하린'), '하린님');
  assert.equal(peerCall(null), '상대방');
});

test('영수증 화면(피그마 F6f 2327:157): 보는 사람마다 날짜 줄 이름, 이름 + 아이디, 변경 새 차용증만 설명', () => {
  const { document, content } = receiptDocuments[9002];
  const documents = documentLists[42].items;
  const borrower = receiptView(content, document.docNo, 'borrower', receiptContractNote(content.contractNo, documents));
  assert.equal(borrower.title, '2-1회차 영수증');
  assert.equal(borrower.headline, '2-1회차 7만원 다 갚았어요');
  assert.deepEqual([borrower.amount, borrower.amountFull], ['7만원', '70,000원']);
  assert.deepEqual(
    borrower.rows.map((row) => [row.label, row.value, row.sub ?? '']),
    [
      ['회차', '2-1회차', ''],
      ['원래 갚을 날', '2027.02.28', ''],
      ['보낸 시각', '2027.02.28 20:05', ''],
      ['보낸 사람', '이하린 (harin_lee)', ''],
      ['받은 사람', '박도윤 (doyun99)', ''],
      ['거래번호', 'T-20270228-0158', ''],
      ['차용증', 'L-20261119-0042-2', '회차를 나눈 새 차용증'],
    ],
  );
  assert.deepEqual([borrower.afterLabel, borrower.after, borrower.afterCount], ['갚은 뒤 남은 돈', '13만원', '2번 남음']);

  const first = receiptDocuments[9001];
  const lender = receiptView(first.content, first.document.docNo, 'lender', receiptContractNote(first.content.contractNo, documents));
  assert.equal(lender.headline, '1회차 10만원 다 받았어요');
  assert.deepEqual(lender.rows[1], { label: '원래 받을 날', value: '2027.01.31' });
  assert.deepEqual(lender.rows[2], { label: '받은 시각', value: '2027.01.31 14:07' });
  assert.deepEqual(lender.rows[6], { label: '차용증', value: 'L-20261119-0042' });
  assert.equal(lender.afterLabel, '받은 뒤 남은 돈');
  assert.equal(receiptView({ ...first.content, remainingInstallments: 0 }, 'R', 'lender', null).afterCount, '');
});

test('상환 중이 아닌 약속은 그 단계 주소로', () => {
  assert.equal(detailElsewhere('REPAYING'), null);
  assert.equal(detailElsewhere('SIGNING'), 'sign');
  assert.equal(detailElsewhere('DISBURSING'), 'fund');
  assert.equal(detailElsewhere('COMPLETED'), 'done');
  assert.equal(detailElsewhere('WAITING_PEER'), 'negotiate');
  assert.equal(detailElsewhere('ENDED'), 'negotiate');
});

test('receiptOf: 영수증 문서만 세어 순서를 정하고, 없는 회차면 null', () => {
  const base = { verifyCode: null, signedAt: null, version: null, changeId: null, changeType: null, superseded: false, status: 'READY' as const, createdAt: '2027-01-31T05:07:00Z' };
  const items = [
    { ...base, documentId: 1, docNo: 'L-1', kind: 'SIGNED' as const, installmentLabel: null },
    { ...base, documentId: 2, docNo: 'R-1', kind: 'RECEIPT' as const, installmentLabel: '1' },
    { ...base, documentId: 3, docNo: 'R-2', kind: 'RECEIPT' as const, installmentLabel: '2-1' },
  ];
  const found = receiptOf(items, '2-1');
  assert.deepEqual([found?.item.docNo, found?.index, found?.total], ['R-2', 2, 2]);
  assert.equal(receiptOf(items, '3'), null);
  assert.equal(receiptOf(undefined, '1'), null);
});

test('receiptBubble: 갚은 사람 영수증만 말풍선, 지금까지 갚은 돈', () => {
  const content = { lender: { name: '박도윤', loginId: 'doyun99' }, borrower: { name: '이하린', loginId: 'harin_lee' } };
  assert.deepEqual(receiptBubble(content, 170_000), { lead: '하린님이 갚은 영수증이에요', title: '도윤님께\n17만원 갚았어요' });
  assert.equal(receiptBubble(content, null).title, '영수증');
});

test('livePdfUrl: 준비된 주소만, 받은 때부터 지난 시간으로 재고 끝나기 10초 안이면 다시 받게 null', () => {
  const receipt = Object.values(receiptDocuments)[0];
  const at = Date.parse('2027-03-01T01:00:00Z');
  const received = { wall: at, mono: 1_000 };
  const later = (ms: number) => ({ wall: at + ms, mono: 1_000 + ms });
  const ready = { document: receipt.document, url: 'https://example.invalid/r.pdf', urlExpiresAt: '2027-03-01T01:05:00Z' };
  assert.equal(livePdfUrl(ready, received, later(PDF_URL_TTL_MS - PDF_URL_MARGIN_MS - 1)), ready.url);
  assert.equal(livePdfUrl(ready, received, later(PDF_URL_TTL_MS - PDF_URL_MARGIN_MS)), null);
  // urlExpiresAt 이 없어도 명세 5분으로 잰다
  assert.equal(livePdfUrl({ ...ready, urlExpiresAt: null }, received, later(PDF_URL_TTL_MS - PDF_URL_MARGIN_MS - 1)), ready.url);
  assert.equal(livePdfUrl({ ...ready, urlExpiresAt: null }, received, later(PDF_URL_TTL_MS)), null);
  assert.equal(livePdfUrl({ ...ready, url: null }, received, received), null);
  assert.equal(livePdfUrl({ ...ready, document: { ...receipt.document, status: 'GENERATING' } }, received, received), null);
  assert.equal(livePdfUrl(undefined, received, received), null);
  assert.equal(PDF_URL_TTL_MS, 5 * 60_000);
});

test('livePdfUrl: 서버 시각을 폰 시계와 바로 비교하지 않는다', () => {
  const receipt = Object.values(receiptDocuments)[0];
  const serverNow = Date.parse('2027-03-01T01:00:00Z');
  const ready = { document: receipt.document, url: 'https://example.invalid/r.pdf', urlExpiresAt: '2027-03-01T01:05:00Z' };
  // 폰 시계가 10분 늦어도 5분을 넘겨 쓰지 않는다(서버 시각과 비교하면 15분이 남은 것으로 보인다)
  const slow = { wall: serverNow - 10 * 60_000, mono: 0 };
  assert.equal(livePdfUrl(ready, slow, { wall: slow.wall + 4 * 60_000, mono: 4 * 60_000 }), ready.url);
  assert.equal(livePdfUrl(ready, slow, { wall: slow.wall + 6 * 60_000, mono: 6 * 60_000 }), null);
  // 받은 뒤 폰 시계를 뒤로 돌려도 앱 시계로 잰 지난 시간을 쓴다
  const received = { wall: serverNow, mono: 0 };
  assert.equal(livePdfUrl(ready, received, { wall: serverNow - 60 * 60_000, mono: 6 * 60_000 }), null);
  // 폰 시계가 앞서 짧게 나오면 다시 읽을 뿐이다
  const fast = { wall: serverNow + 10 * 60_000, mono: 0 };
  assert.equal(livePdfUrl(ready, fast, fast), null);
  // 앱 시계가 없는데 폰 시계가 거꾸로 가면 얼마나 지났는지 몰라 다시 읽는다
  assert.equal(livePdfUrl(ready, { wall: serverNow, mono: null }, { wall: serverNow - 1, mono: null }), null);
});

test('readyPdfUrl: 갓 다시 읽은 주소는 시간을 따지지 않고, 다 만든 문서의 주소만', () => {
  const receipt = Object.values(receiptDocuments)[0];
  const ready = { document: receipt.document, url: 'https://example.invalid/r.pdf', urlExpiresAt: '2000-01-01T00:00:00Z' };
  assert.equal(readyPdfUrl(ready), ready.url);
  assert.equal(readyPdfUrl({ ...ready, url: null }), null);
  assert.equal(readyPdfUrl({ ...ready, document: { ...receipt.document, status: 'FAILED' } }), null);
  assert.equal(readyPdfUrl(undefined), null);
});

// ─── F6b 한 번에 갚는 약속(11번, 피그마 12.20 F6b 2316:34 s1, 2316:1050 b1, 2316:1236 b2, 2333:148 s5) ─────

const oneShotItem: Installment = {
  installmentId: 5501,
  label: '1',
  dueDate: '2026-12-17',
  amount: 50_000,
  status: 'SCHEDULED',
  overdueDays: 0,
  paidAt: null,
  payable: true,
  receiptDocumentId: null,
};
const oneShotList = (patch: Partial<Installment> = {}, extra: Partial<InstallmentList> = {}): InstallmentList => ({
  principal: 50_000,
  paid: 0,
  remaining: 50_000,
  installments: [{ ...oneShotItem, ...patch }],
  pendingRepayment: null,
  disbursedAt: '2026-12-03T06:00:00Z',
  ...extra,
});

test('한 번에 갚는 약속은 살아 있는 회차가 하나뿐인 약속(1회차를 나눈 약속은 아님)', () => {
  assert.equal(isOneShot(oneShotList().installments), true);
  assert.equal(isOneShot(baseInstallmentList.installments), false);
  assert.equal(isOneShot([{ label: '1', status: 'SUPERSEDED' }, { label: '1-1', status: 'SCHEDULED' }, { label: '1-2', status: 'SCHEDULED' }]), false);
  assert.equal(isOneShot([{ label: '1', status: 'SUPERSEDED' }, { label: '1', status: 'SCHEDULED' }]), true);
  assert.equal(isOneShot([]), false);
});

test('F6b s1 갚는 날(12/17): 말풍선, 알약 옆 글, 막대 아래 글, 다음에 갚을 날 「한 번에」, 원장 「한 번에 갚기 / 12/17(목) 오늘」, 버튼 「5만원 갚기」', () => {
  const list = oneShotList();
  const today = '2026-12-17';
  assert.equal(detailHeadline(list, 'borrower', today), '오늘은 5만원\n한 번에 갚는 날이에요');
  assert.equal(detailCard(list, 'borrower', today).paidNote, '한 번에 갚는 약속이에요');
  assert.deepEqual(installmentBarNotes(list.installments), { 5501: '한 번에 5만원' });
  const next = nextDue(list.installments, today, 'borrower');
  assert.deepEqual([next?.name, next?.amount, next?.date, next?.tail, next?.oneShot], ['한 번에', '5만원', '12/17(목)', ' 오늘', true]);
  assert.equal(next && repayButtonText(next), '5만원 갚기');
  const [row] = ledgerRows(list, 'borrower', today);
  assert.deepEqual([row.name, row.date, row.tail, row.amount, row.badge], ['한 번에 갚기', '12/17(목)', ' 오늘', '5만원', 'current']);
  // 빌려준 사람 쪽 글은 그대로(피그마에 없음)
  assert.equal(nextDue(list.installments, today, 'lender')?.name, '1회차');
  assert.equal(ledgerRows(list, 'lender', today)[0].name, '1회차');
  // 결과를 모르는 갚기가 있으면 회차 이름 없이 「5만원 갚기를⏎확인하고 있어요」
  const pending = oneShotList({ payable: false }, { pendingRepayment: { ...confirmingRepayment, installmentId: 5501, amount: 50_000 } });
  assert.equal(confirmingTile(pending, 'borrower', '정유나')?.title, '5만원 갚기를\n확인하고 있어요');
});

test('나눈 약속의 원장과 갚기 버튼 글은 그대로, 이번 차례가 오늘이면 원장에 「오늘」(12.20 F6a s1 2308:235)', () => {
  const next = nextDue(baseInstallmentList.installments, MOCK_TODAY, 'borrower');
  assert.equal(next?.oneShot, false);
  assert.equal(next && repayButtonText(next), `${next?.name} ${next?.amount} 갚기`);
  const dueToday = withSecondPart({ dueDate: MOCK_TODAY, payable: true });
  const current = ledgerRows(dueToday, 'borrower', MOCK_TODAY).find((row) => row.badge === 'current');
  assert.equal(current?.tail, ' 오늘');
  assert.equal(ledgerRows(dueToday, 'borrower').find((row) => row.badge === 'current')?.tail, '');
  assert.equal(ledgerRows(dueToday, 'lender', MOCK_TODAY).find((row) => row.badge === 'current')?.tail, '');
});

test('F6b b1 상환일 전(12/14)은 이유 「12/17(목)부터 갚을 수 있어요」, b2 연체 중(12/18)이면 버튼 위 안내 한 줄', () => {
  const before = oneShotList({ payable: false });
  const next = nextDue(before.installments, '2026-12-14', 'borrower');
  assert.equal(repayBlockReason(next, '2026-12-14'), '12/17(목)부터 갚을 수 있어요');
  assert.equal(repayLateNote(next), null);
  assert.equal(ledgerRows(before, 'borrower', '2026-12-14')[0].tail, '');

  const late = oneShotList({ status: 'OVERDUE', overdueDays: 1 });
  const lateNext = nextDue(late.installments, '2026-12-18', 'borrower');
  assert.deepEqual([lateNext?.date, lateNext?.tail, lateNext?.late], ['12/17(목)', ' 지남', true]);
  assert.equal(repayLateNote(lateNext), '지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.');
  assert.deepEqual(borrowerFooterReasons({ confirming: false, repay: null, change: null, note: repayLateNote(lateNext) }), {
    kind: 'each',
    repay: null,
    change: null,
    note: '지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.',
  });
  // 서버가 막으면(payable false) 안내하지 않는다. 나눈 약속의 연체도 안내 없음(F6g b2 처럼)
  assert.equal(repayLateNote(lateNext && { ...lateNext, payable: false }), null);
  assert.equal(repayLateNote(lateNext && { ...lateNext, oneShot: false }), null);
  assert.deepEqual(ledgerRows(late, 'borrower', '2026-12-18').map((row) => [row.name, row.date, row.tail]), [['한 번에 갚기', '12/17(목)', ' 지남']]);
  assert.equal(detailHeadline(late, 'borrower', '2026-12-18'), '5만원이\n1일 늦었어요');
});

test('F6b s5 완납 영수증: 「완납 영수증」, 「5만원 다 갚았어요」, 회차 「한 번에 갚기」, 「갚은 뒤 남은 돈 0원 완납」(2333:148)', () => {
  const { content } = receiptDocuments[9001];
  const paidOff = {
    ...content,
    installmentLabel: '1',
    dueDate: '2026-12-17',
    amount: 50_000,
    principal: 50_000,
    remainingAfter: 0,
    remainingInstallments: 0,
    contractNo: 'L-20261203-0021',
  };
  const view = receiptView(paidOff, 'R-20261217-0005', 'borrower', null, { ended: true });
  assert.equal(view.title, '완납 영수증');
  assert.equal(view.headline, '5만원 다 갚았어요');
  assert.deepEqual(view.rows[0], { label: '회차', value: '한 번에 갚기' });
  assert.deepEqual([view.afterLabel, view.after, view.afterCount], ['갚은 뒤 남은 돈', '0원', '완납']);
  // 약속이 아직 완납이 아니면(완납이 늦게 옴) 판 제목은 「한 번에 갚기 영수증」, 나머지는 같다
  const waiting = receiptView(paidOff, 'R-20261217-0005', 'borrower', null, { ended: false });
  assert.equal(waiting.title, '한 번에 갚기 영수증');
  assert.deepEqual([waiting.headline, waiting.afterCount], ['5만원 다 갚았어요', '완납']);
  // 받은 사람 영수증과 나눈 약속 영수증은 그대로
  assert.equal(receiptView(paidOff, 'R', 'lender', null, { ended: true }).title, '1회차 영수증');
  assert.equal(receiptView(paidOff, 'R', 'borrower', null, false).afterCount, '');
});
