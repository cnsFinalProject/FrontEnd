// 서명한 차용증(API-DOC-01 SIGNED, API-DOC-02) 목업 가운데 서명 흐름으로 체결한 약속의 것과 목업 PDF, 주인 진성민
// 상환 중, 끝난 약속의 차용증은 이미 repayStory.ts, closedStory.ts 에 있다. 여기는 협상 목업 저장소에서 체결(CONCLUDED)까지 간 약속:
//   도우미 이야기 약속 1071, 1072(helper.ts)와 묶음 조정 요청을 받은 약속 1081(bundleReceived.ts)의 차용증도 여기서 준다.
//   /contract/3201/sign/document(맺은 약속 시작 번호, 송금 전이라 내려받기 잠김), 4005 등에서 서명을 마친 뒤.
// 목업 PDF 는 앱의 받기, 보기, 내려받기를 실제 PDF 로 돌려 보려고 바이트를 직접 만든다. 글꼴을 넣지 않아 보는 기기의 한글 글꼴로 그려진다.
// 생년월일, 휴대폰 번호, 지문은 넣지 않고 「목업 문서」라고 적는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { summaryLines } from '../../../domain/originalPaper.ts';
import { moneyText } from '../../../domain/money.ts';
import { type DevFlags, useDevState } from '../../../store/devState.ts';
import type { ContractDetail, ContractStatus, DocumentItem, DocumentList, PartyRole, SignedDocument } from '../../../types/index.ts';
import { receivedStoryTerms } from './bundleReceived.ts';
import { withMockChangeDocuments } from './change.ts';
import { helperStoryDocuments, helperStoryList } from './helper.ts';
import { getNegotiateContract } from './negotiate.ts';
import { mockMyParty } from './original.ts';

const URL_TTL_MS = 5 * 60_000;
const SIGNED_STATUS: ReadonlySet<ContractStatus> = new Set(['CONCLUDED', 'DISBURSING', 'REPAYING', 'COMPLETED']);

type Signed = { detail: ContractDetail; item: DocumentItem; record: NonNullable<DocumentList['signatureRecord']> };

/** 서명이 끝난 협상 목업 약속의 차용증. 없거나 아직 서명 전이면 null */
function signedOf(contractId: number, flags: DevFlags, now: number): Signed | null {
  const detail = getNegotiateContract(contractId, flags, now);
  if (!detail || !SIGNED_STATUS.has(detail.status) || !detail.contractNo || !detail.latestOffer) return null;
  const roles: PartyRole[] = ['LENDER', 'BORROWER'];
  // 시작 번호 3201 은 서명 시각이 없다. 합의한 시각을 쓴다
  const agreedAt = detail.latestOffer.respondedAt ?? detail.latestOffer.createdAt;
  const signatures = roles.map((role) => ({
    role,
    name: role === detail.myRole ? mockMyParty(role).name : (detail.peer?.name ?? '상대'),
    signedAt: detail.document?.signatures.find((one) => one.role === role)?.signedAt ?? agreedAt,
  }));
  const signedAt = detail.concludedAt ?? agreedAt;
  return {
    detail,
    record: { contractNo: detail.contractNo, signatures },
    item: {
      documentId: 800_000 + contractId,
      docNo: detail.contractNo,
      verifyCode: null,
      signedAt,
      kind: 'SIGNED',
      version: detail.document?.version ?? 1,
      changeId: null,
      changeType: null,
      superseded: false,
      installmentLabel: null,
      status: 'READY',
      createdAt: signedAt,
    },
  };
}

/** API-DOC-02. 협상 목업에 있는데 아직 서명 전이면 빈 목록, 협상 목업에 없으면 null */
export function concludedDocuments(contractId: number, flags: DevFlags, now = Date.now()): DocumentList | null {
  const signed = signedOf(contractId, flags, now);
  if (signed) return { items: [signed.item], signatureRecord: signed.record };
  return getNegotiateContract(contractId, flags, now) ? { items: [], signatureRecord: null } : null;
}

/** API-DOC-01 SIGNED. 송금이 끝나기 전(CONCLUDED, DISBURSING)은 downloadable false */
export function concludedSigned(contractId: number, version: number, url: (documentId: number) => string, flags: DevFlags, now = Date.now()): SignedDocument | null {
  const signed = signedOf(contractId, flags, now);
  if (!signed || signed.item.version !== version) return null;
  const terms = signed.detail.latestOffer?.terms;
  return {
    documentId: signed.item.documentId,
    contractNo: signed.item.docNo,
    docHash: null,
    url: url(signed.item.documentId),
    urlExpiresAt: new Date(now + URL_TTL_MS).toISOString(),
    status: 'READY',
    downloadable: signed.detail.status === 'REPAYING' || signed.detail.status === 'COMPLETED',
    terms: {
      amount: terms?.amount ?? 0,
      installments: (terms?.installments ?? []).map((row) => ({ label: String(row.seq), dueDate: row.dueDate, amount: row.amount })),
    },
  };
}

/**
 * API-DOC-01 SIGNED 도우미 이야기 약속(1071, 1072)과 묶음 조정 요청을 받은 약속(1081). 문서 목록에 있고 두 사람이 서명한 판만. 아니면 null.
 * 조건은 1071, 1072 는 지금 회차, 새 일정이 적용되는 1081 은 그 판의 일정
 */
export function helperSigned(contractId: number, version: number, url: (documentId: number) => string, now = Date.now()): SignedDocument | null {
  const list = withMockChangeDocuments(contractId, helperStoryDocuments(contractId));
  const item = list?.items.find((one) => one.kind === 'SIGNED' && one.version === version && one.signedAt !== null);
  const rows = receivedStoryTerms(contractId, version) ?? helperStoryList(contractId)?.installments.filter((row) => row.status !== 'SUPERSEDED');
  if (!item || !rows) return null;
  return {
    documentId: item.documentId,
    contractNo: item.docNo,
    docHash: null,
    url: url(item.documentId),
    urlExpiresAt: new Date(now + URL_TTL_MS).toISOString(),
    status: 'READY',
    downloadable: true,
    terms: { amount: rows.reduce((sum, row) => sum + row.amount, 0), installments: rows.map(({ label, dueDate, amount }) => ({ label, dueDate, amount })) },
  };
}

/** 「차용증 PDF 만드는 중」 스위치: 주소 없이 GENERATING */
export function withMaking(doc: SignedDocument, flags: DevFlags): SignedDocument {
  return flags.signedPdfMaking ? { ...doc, status: 'GENERATING', url: null, urlExpiresAt: null } : doc;
}

/** 「차용증 PDF 주소 만료」 스위치: 같은 켜짐 동안 첫 받기만 403(만료된 주소). 다시 읽은 주소로는 받아진다. 스위치를 끄거나 초기화하면 되돌린다 */
let expiredOnce = false;
useDevState.subscribe((state) => {
  if (!state.signedPdfExpired) expiredOnce = false;
});
export function takeExpired(flags: DevFlags): boolean {
  if (!flags.signedPdfExpired || expiredOnce) return false;
  expiredOnce = true;
  return true;
}

/** 글 한 줄을 PDF 의 UCS-2 16진수 글로 */
const hex = (text: string) => `<${Array.from(text, (char) => char.charCodeAt(0).toString(16).padStart(4, '0')).join('')}>`;

/** 목업 PDF 한 쪽(A4). 문서번호와 조건만 적는다 */
export function mockSignedPdf(doc: Pick<SignedDocument, 'contractNo' | 'terms'>): Uint8Array {
  const lines: { size: number; text: string }[] = [
    { size: 26, text: '차 용 증' },
    { size: 13, text: '(금전소비대차 계약서)' },
    { size: 13, text: `문서번호 ${doc.contractNo}` },
    { size: 18, text: `빌린 돈 ${moneyText(doc.terms.amount)}, 이자 없음` },
    ...summaryLines(doc.terms).map((line) => ({ size: 15, text: `${line.name}  ${line.date}  ${line.amount}` })),
    { size: 12, text: '목업 문서예요. 실제 차용증이 아니에요.' },
  ];
  let y = 770;
  const content = lines
    .map(({ size, text }) => {
      y -= size + 16;
      return `BT /F1 ${size} Tf 60 ${y} Td ${hex(text)} Tj ET`;
    })
    .join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type0 /BaseFont /HYGoThic-Medium /Encoding /UniKS-UCS2-H /DescendantFonts [6 0 R] >>',
    '<< /Type /Font /Subtype /CIDFontType0 /BaseFont /HYGoThic-Medium /CIDSystemInfo << /Registry (Adobe) /Ordering (Korea1) /Supplement 1 >> /DW 1000 /W [1 95 500] /FontDescriptor 7 0 R >>',
    '<< /Type /FontDescriptor /FontName /HYGoThic-Medium /Flags 4 /FontBBox [-6 -145 1003 880] /ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 737 /StemV 58 >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(body, (char) => char.charCodeAt(0));
}
