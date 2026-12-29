// 서명 전 원문(API-DOC-01 type=ORIGINAL) 목업, 주인 진성민
// 계약은 협상 목업 저장소(negotiate.ts)에서 읽는다. 합의한 조건(latestOffer.terms)이 그대로 원문 조건(terms)이 된다.
// 진짜 PDF 를 만들지 않고, 원문 글(content)과 조건을 이은 글을 UTF-8 바이트로 바꿔 「PDF 바이트」로 쓴다. 지문(docHash)은 그 바이트의 SHA-256 이다.
// 그래서 앱이 바이트를 받아 직접 계산한 지문과 서버 지문이 같다(「원문 지문 다름」 스위치면 다르다).
// 원문 글은 피그마 「1208 프론트」 F4c s2(1860:2153)의 종이 글이다. 다른 점(실제 글은 서버 몫):
//   계약일은 날짜 대신 「두 사람 서명이 모두 끝난 날」(F-CTR-17 「원문에는 날짜를 미리 적지 않는다」),
//   제1조 차용일도 날짜 대신 「두 사람 서명이 모두 끝난 뒤 채권자가 위 금액을 이체한 날」(같은 까닭),
//   제5조는 「협상 기록(1~3차 제안)」의 차수를 빼고, 비대면(초대)이면 비대면 문구(피그마에는 대면 문구만),
//   당사자 생년월일과 휴대폰은 목업 사람(박도윤 user.ts doyunMe, 이하린 contract.ts harinAsPeer) 값.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { ContractDetail, OriginalContent, OriginalDocument, OriginalParty, PartyRole } from '../../../types/index.ts';
import { harinAsPeer } from './contract.ts';
import { getNegotiateContract } from './negotiate.ts';
import { doyunMe } from './user.ts';

/** 목업 원문 PDF 주소. 실제로 열지 않는다(바이트는 mockOriginalBytes) */
const mockOriginalUrl = (contractId: number) => `https://example.invalid/mock-original/${contractId}.pdf`;

/** 원문 PDF 주소 유효 시간(명세 presigned 5분) */
const URL_TTL_MS = 5 * 60_000;

/** 목업 상대의 생년월일(Peer 에는 가린 값만 있어 원문 종이용으로 따로 둔다) */
const HARIN_BIRTH = '1999-03-15';
const PEER_BIRTH: Record<string, string> = { 이하린: HARIN_BIRTH, 박도윤: doyunMe.birthDate };

function party(role: PartyRole, name: string, birthDate: string, phoneMasked: string): OriginalParty {
  return { role, name, birthDate, phoneMasked, identityVerified: true };
}

/**
 * 이 약속에서 나인 사람. 목업의 내 정보(API-USR-19)는 늘 박도윤이지만, 빌리는 사람 쪽 약속은 상대가 박도윤이고 나는 이하린이다
 * (연결, 협상 목업의 받는 흐름과 같은 가정)
 */
export function mockMyParty(myRole: PartyRole): { name: string; birthDate: string; phoneMasked: string } {
  if (myRole === 'LENDER') return doyunMe;
  return { name: harinAsPeer.name, birthDate: HARIN_BIRTH, phoneMasked: harinAsPeer.phoneMasked ?? '010-****-0000' };
}

/** 처음 차용증과 변경 새 차용증(fixtures/bundleReceived.ts)이 같이 쓰는 글: 전문, 제3조와 제4조, 아래 안내 */
export const ORIGINAL_PREAMBLE = '채무자는 채권자로부터 아래와 같이 금전을 차용하였음을 확인하고, 다음 조건에 따라 변제할 것을 약정한다.';
export const ORIGINAL_COMMON_ARTICLES: OriginalContent['articles'] = [
  {
    no: 3,
    title: '미리 갚기',
    body: '채무자는 변제일 전에 미리 갚을 수 없다. 변제 일정은 앱의 변경 요청(회차 나누기, 날짜 미루기)으로 상대의 동의를 받아서만 바꾸며, 변경은 이 계약에서 3번까지 할 수 있고 수수료는 없다.',
  },
  {
    no: 4,
    title: '전자문서와 전자서명',
    body: '이 계약은 「전자문서 및 전자거래 기본법」에 따른 전자문서로 작성하며, 당사자는 「전자서명법」에 따른 전자서명으로 기명날인을 갈음한다. 서명 완료 시점의 문서 지문(SHA-256)과 일치하는 문서만 원본으로 본다.',
  },
];
export const ORIGINAL_NOTES: OriginalContent['notes'] = ['갚는 날을 넘기면 지연손해금은 법이 정한 바에 따른다.', '영수증과 증명서는 앱에서 무료로 바로 받을 수 있다.', '이 차용증만으로는 강제집행을 할 수 없다.'];

function contentOf(detail: ContractDetail): OriginalContent {
  const mine = mockMyParty(detail.myRole);
  const me = party(detail.myRole, mine.name, mine.birthDate, mine.phoneMasked);
  const peerName = detail.peer?.name ?? '상대';
  const peer = party(detail.myRole === 'LENDER' ? 'BORROWER' : 'LENDER', peerName, PEER_BIRTH[peerName] ?? '1999-01-01', detail.peer?.phoneMasked ?? '010-****-0000');
  const count = detail.latestOffer?.terms.installments.length ?? 1;
  return {
    parties: [me, peer].sort((a, b) => (a.role === 'LENDER' ? -1 : b.role === 'LENDER' ? 1 : 0)),
    preamble: ORIGINAL_PREAMBLE,
    articles: [
      {
        no: 1,
        title: '차용일과 지급',
        body: '차용일은 두 사람 서명이 모두 끝난 뒤 채권자가 위 금액을 이체한 날로 하며, 채권자는 채무자에게 위 금액을 이체하여 지급한다. 이체가 확인된 때 대여가 실행된 것으로 본다.',
      },
      { no: 2, title: '변제 방법', body: `채무자는 다음과 같이 ${count}회에 나누어 채권자에게 변제한다.` },
      ...ORIGINAL_COMMON_ARTICLES,
      {
        no: 5,
        title: '체결 방식',
        body:
          detail.method === 'QR'
            ? '이 계약은 당사자가 직접 만나 일회용 QR 스캔과 상대 확인을 거친 뒤 각자의 기기에서 전자서명하는 방식으로 체결하였다. 연결 기록(세션 번호, 시각), 협상 기록 및 제1조에 따른 이체 기록은 부속서류로서 이 계약과 하나의 문서번호로 보관한다.'
            : '이 계약은 당사자가 아이디로 초대하고 상대 확인을 거친 뒤 각자의 기기에서 전자서명하는 방식으로 체결하였다. 연결 기록(초대 열람, 상대 확인 시각), 협상 기록 및 제1조에 따른 이체 기록은 부속서류로서 이 계약과 하나의 문서번호로 보관한다.',
      },
    ],
    notes: [...ORIGINAL_NOTES],
    contractDateLine: '계약일 두 사람 서명이 모두 끝난 날',
  };
}

/** 글을 UTF-8 바이트로(Hermes 에 TextEncoder 가 없을 때도 같게) */
export function utf8Bytes(text: string): Uint8Array {
  const out: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) as number;
    if (code < 0x80) out.push(code);
    else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 63));
    else if (code < 0x10000) out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    else out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
  }
  return Uint8Array.from(out);
}

/** 서명 단계 계약. 없거나 서명 단계가 아니면 던진다 */
function signingContract(contractId: number, flags: DevFlags, now: number): ContractDetail {
  const detail = getNegotiateContract(contractId, flags, now);
  if (!detail) throw apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
  // 합의 전이거나 끝난 협상에는 서명 전 원문이 없다(합의 때 만들고, 끝나면 30일 뒤 지움. 그 전에도 서명할 수 없으니 보이지 않음)
  if (detail.status !== 'SIGNING' || !detail.latestOffer || !detail.contractNo) throw apiError('DOCUMENT_NOT_FOUND', '원문이 없어요.', 404);
  return detail;
}

/** 원문 「PDF」 바이트. 원문 글과 조건이 같으면 같은 바이트다 */
export function mockOriginalBytes(contractId: number, flags: DevFlags, now = Date.now()): Uint8Array {
  const detail = signingContract(contractId, flags, now);
  const terms = detail.latestOffer?.terms;
  return utf8Bytes(`%PDF-1.7 baroborrow mock original\n${JSON.stringify({ contractNo: detail.contractNo, terms, content: contentOf(detail) })}\n%%EOF`);
}

/**
 * API-DOC-01 GET /contracts/{contractId}/document?type=ORIGINAL.
 * 스위치: 「원문 만드는 중」 → GENERATING(url, 지문 없음), 「원문 지문 다름」 → 지문이 바이트와 다름
 */
export function getOriginal(contractId: number, flags: DevFlags, now = Date.now()): OriginalDocument {
  const detail = signingContract(contractId, flags, now);
  const offer = detail.latestOffer;
  if (!offer) throw apiError('DOCUMENT_NOT_FOUND', '원문이 없어요.', 404);
  const terms = {
    amount: offer.terms.amount,
    installments: offer.terms.installments.map((item, i) => ({ label: String(i + 1), dueDate: item.dueDate, amount: item.amount })),
  };
  const ready = !flags.originalGenerating;
  const bytes = ready ? mockOriginalBytes(contractId, flags, now) : null;
  const hash = bytes ? sha256Hex(bytes) : null;
  return {
    documentId: 7000 + contractId,
    contractNo: detail.contractNo as string,
    // 「원문 지문 다름」: 서버가 다른 판(예: 다시 합의하기 전 원문)의 지문을 들고 있다
    docHash: hash && flags.originalHashMismatch ? sha256Hex(utf8Bytes(`${hash}:other`)) : hash,
    url: ready ? mockOriginalUrl(contractId) : null,
    urlExpiresAt: ready ? new Date(now + URL_TTL_MS).toISOString() : null,
    status: ready ? 'READY' : 'GENERATING',
    downloadable: false,
    terms,
    content: contentOf(detail),
  };
}
