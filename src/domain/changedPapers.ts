// 7d s2 「약속 문서」의 차용증 카드: 지금 약속의 차용증과 대체된 이전 차용증들. 주인 진성민(4.6.4)
// 모두 서버 값이다(문서 목록 API-DOC-02, 요청 API-CTR-33). 모르는 줄은 만들지 않는다. 문서확인번호는 차용증 보기(F4n)처럼 보이지 않는다(12.08). 이전 차용증의 금액과 회차 수(피그마 「30만 원, 3회」)는 목록에 없어 그리지 않는다(src/api/MISSING.md).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeRequest, DocumentItem, DocumentList, PartyRole } from '../types/index.ts';
import { currentContractDocument } from './contractDetail.ts';
import { formatDeadline, parseDeadline } from './remaining.ts';
import { signatureText, signedLine } from './signedPaper.ts';

export type ChangedPaper = {
  key: string;
  /** 판 번호. 없으면 PDF 를 열 수 없다 */
  version: number | null;
  /** 지금 약속의 차용증. 아니면 대체됨 */
  live: boolean;
  docNo: string;
  signed: string;
  lines: { label: string; value: string }[];
  status: DocumentItem['status'];
};

const whoWhen = (name: string, at: string | null | undefined): string | null => {
  const time = parseDeadline(at);
  return time === null ? null : `${name}, ${formatDeadline(time)}`;
};

/** 두 사람이 서명한 차용증만: 지금 판이 먼저, 그 뒤 새 판부터. change 는 방금 바뀐 요청이고 그 판에만 제안과 수락 줄을 붙인다 */
export function changedPapers(list: DocumentList, change: ChangeRequest, names: Readonly<Record<PartyRole, string>>): ChangedPaper[] {
  const live = currentContractDocument(list.items);
  const acceptor: PartyRole = change.requesterRole === 'LENDER' ? 'BORROWER' : 'LENDER';
  return list.items
    .filter((item) => item.kind === 'SIGNED' && item.signedAt != null)
    .sort((a, b) => Number(b === live) - Number(a === live) || (b.version ?? 0) - (a.version ?? 0))
    .map((item) => {
      const mine = item.changeId === change.changeId;
      const lines = [
        ['제안', mine ? whoWhen(names[change.requesterRole], change.createdAt) : null],
        ['수락', mine ? whoWhen(names[acceptor], change.answeredAt) : null],
        ['서명', item === live ? signatureText(list.signatureRecord, item) : null],
      ] as const;
      return {
        key: String(item.documentId),
        version: item.version,
        live: item === live,
        docNo: item.docNo,
        signed: signedLine(item.signedAt),
        lines: lines.flatMap(([label, value]) => (value ? [{ label, value }] : [])),
        status: item.status,
      };
    });
}
