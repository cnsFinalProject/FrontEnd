// F9e 끝난 약속 상세, 두 역할 같은 화면, 주인 탁유진(13번, WBS 4.5.17)
// 피그마 12.20 F9e 2370:52(긴 화면 2370:55). 앱바 「끝난 약속 상세」, 아래 고정 「끝난 약속 목록」(→ F9d) + 글자 버튼 「홈으로」(결정 4).
// - s1 완납(COMPLETED): 말풍선 「하린님과의 약속 / 30만원⏎모두 받았어요」(편안한 수달), 판 「완납한 약속」(1 / 2): 약속 카드(아이디, 「다 받았어요」,
//   「완납」 + 「약속 번호 L-…」) + 회차별 영수증(「영수증 ›」 → 영수증, from=closed 로 뒤로 오면 여기, 결정 8),
//   판 「문서」(2 / 2): 차용증 원문(지금 판), 예전 차용증(대체됨), 완납 확인서, 거래 내역 증명서 줄 + PDF 저장 두 버튼 + 아래 안내 두 줄.
//   b1 한 번에 갚은 약속(유나): 막대 하나 「한 번 5만원」, 영수증 타일 「영수증」, 문서 셋(지금 판 알약 없음).
// - s2 취소(CANCELLED, CANCEL_AGREED, UNSENT_24H): 말풍선 「민재님과의 약속 / 보내기 전에⏎취소됐어요」, 판 「취소된 약속」(1 / 2): 회색 카드, 큰 안내 줄,
//   기록 타일, 판 「문서」(2 / 2): 차용증 원문 한 줄(보기만 돼요 설명) + 아래 안내.
// - b2 협상 종료(ENDED): 말풍선 「서준님과의 약속 / 서명 전에⏎끝났어요」, 판 「남은 기록」(1 / 1): 큰 안내 줄(30일 안이면 「지워요」 가안, 결정 17),
//   기록 타일, 한 줄 「돈이 오가지 않아 영수증과 확인서도 없어요」. 문서 판은 없다.
// 차용증 「보기 ›」는 서명한 그 판의 PDF 주소(API-DOC-01 SIGNED, version)를 연다(결정 6, b3 뷰어는 뒤로 미룸). 완납 확인서, 거래 내역 증명서 「보기 ›」는
// F9c 와 같은 미리보기를 줄 아래에 펼친다(피그마 메모 「F9c s2, s3 문서 모양」). 내용을 읽지 못하면 그 자리에 「문서를 불러오지 못했어요」(가안).
// 막 완납되어 확인서와 증명서가 아직 목록에 없으면(F6b s4 에서 바로 오는 길) F9c b2 처럼 3초마다(10번까지) 목록을 다시 읽고 기다림 타일
// 「확인서를 만들고 있어요」(증명서만 없으면 「증명서를 만들고 있어요」, 가안)를 둔다. 목록에 있는 문서는 줄과 PDF 버튼을 그린다.
// 협상 종료(b2)는 문서 목록을 읽지 않는다. 서버가 약속 금액(latestOffer)을 주지 않거나 상대가 거둔 제안이면(F-CTR-12, domain agreedAmount) 카드 금액과 「약속 금액」 줄을 그리지 않는다. b4 PDF 만드는 중(그 버튼만 흐림 + 아래 한 줄), b5 PDF 를 받지 못함,
// a1 불러오지 못함, a2 볼 수 없는 약속(ClosedFallback). 값은 서버 값이고 글은 domain/closed 가 고른다.

import { useState } from 'react';
import { View } from 'react-native';

import { closedListToday } from '@/api/contract';
import {
  agreedAmount,
  baseContractNo,
  CANCELLED_NOTE,
  cancelledCardDate,
  closedBubble,
  closedCard,
  closedDocRows,
  closedReceiptRows,
  ENDED_NOTE,
  endedBand,
  endedRecord,
  paidNote,
  receiptTileTitle,
} from '@/domain/closed';
import type { Contract } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { InstallmentLedger } from '../../contract/shared/parts/InstallmentLedger';
import { BrokenPaper } from '../../sign/shared/F4nDocument/F4nDocument.dialogs';
import { ClosedFallback } from './ClosedFallback';
import { OTTER_140_CROP, styles } from './closed.styles';
import { PdfReceiveFailed } from './F9Closed.dialogs';
import { useClosedData } from './hooks/useClosedData';
import { useClosedLinks } from './hooks/useClosedLinks';
import { usePaidOffDocs } from './hooks/usePaidOffDocs';
import { useSignedPdf } from './hooks/useSignedPdf';
import { ClosedCard } from './parts/ClosedCard';
import { ClosedFooter, ClosedNote, PdfButtons } from './parts/ClosedParts';
import { DocumentRows } from './parts/DocumentRows';
import { EndedBand, EndedRecordTile } from './parts/EndedRecord';
import { CertificateSlot, DocWaitTile, PayoffSlot } from './parts/PaidOffPlates';

const TITLE = '끝난 약속 상세';

export function F9eClosedDetail({ contract }: { contract: Contract }) {
  const completed = contract.status === 'COMPLETED';
  // 협상 종료(b2)는 문서 판이 없어 문서 목록을 읽지도 기다리지도 않는다
  const data = useClosedData(contract, { installments: completed, waitDocs: completed, documents: contract.status !== 'ENDED' });
  const docs = usePaidOffDocs(contract.contractId, completed ? data.documents.data?.items : undefined, data.people);
  const signedPdf = useSignedPdf(contract.contractId, docs.watchBlocked);
  const links = useClosedLinks(contract.contractId);
  const [open, setOpen] = useState<{ payoff: boolean; certificate: boolean }>({ payoff: false, certificate: false });

  // 문서를 읽다 약속 전체를 볼 수 없다고 오면(docs.blocked) 예전 내용이 남아 있어도 a2 를 먼저 그린다
  const blocked = data.blocked ?? docs.blocked;
  if (blocked || data.failed || !data.ready) {
    return <ClosedFallback screen="F9e" error={blocked ?? data.failed} onRetry={data.retry} retrying={data.retrying} onBack={links.back} />;
  }

  const footer = <ClosedFooter primary={{ label: '끝난 약속 목록', onPress: links.closedList }} quiet={{ label: '홈으로', onPress: links.home }} />;
  const items = data.documents.data?.items;
  const amount = completed ? (data.installments.data?.principal ?? null) : agreedAmount(contract);
  const bubble = closedBubble(contract.status, contract.me, data.peerName, amount);
  const peerLoginId = contract.peer?.loginId ?? null;

  const docRows = closedDocRows(items, contract.status, data.installments.data?.installments ?? []);
  // 차용증 PDF 주소를 읽는 동안 그 줄 「보기 ›」 자리에 도는 표시
  const busyKey = signedPdf.openingVersion === null ? null : (docRows.find((row) => row.kind === 'signed' && row.version === signedPdf.openingVersion)?.key ?? null);
  const onDoc = (key: string) => {
    if (key === 'payoff') setOpen((now) => ({ ...now, payoff: !now.payoff }));
    else if (key === 'certificate') setOpen((now) => ({ ...now, certificate: !now.certificate }));
    else {
      const row = docRows.find((item) => item.key === key);
      if (row?.version != null) signedPdf.open(row.version);
    }
  };

  let plates;
  if (completed && data.installments.data) {
    const list = data.installments.data;
    const card = closedCard(contract, list, 'detail');
    const pdfItems = [
      docs.payoff
        ? {
            key: 'payoff',
            label: '완납 확인서 PDF 저장',
            generating: docs.payoffPdf.generating,
            saving: docs.payoffPdf.saving,
            onPress: docs.payoffPdf.save,
            makingLine: '완납 확인서 PDF를 만드는 중이에요',
          }
        : null,
      docs.certificate
        ? {
            key: 'certificate',
            label: '거래 내역 증명서 PDF 저장',
            generating: docs.certificatePdf.generating,
            saving: docs.certificatePdf.saving,
            onPress: docs.certificatePdf.save,
            makingLine: '거래 내역 증명서 PDF를 만드는 중이에요',
          }
        : null,
    ].filter((item) => item !== null);
    const contractNo = baseContractNo(items, contract.contractNo);
    plates = (
      <>
        <StepCard header={{ index: 1, total: 2, title: '완납한 약속' }}>
          <ClosedCard
            tone={contract.me === 'lender' ? 'lend' : 'repay'}
            top={card.period}
            peerName={data.peerName}
            peerLoginId={peerLoginId}
            amount={card.amount}
            under={card.doneText}
            bars={card}
            pill={{ text: '완납', tone: 'done' }}
            foot={contractNo ? `약속 번호 ${contractNo}` : null}
          />
          <InstallmentLedger
            title={receiptTileTitle(list.installments)}
            rows={closedReceiptRows(list.installments, contract.me)}
            onReceipt={(row) => links.receipt(row.label, 'closed')}
          />
        </StepCard>
        <StepCard header={{ index: 2, total: 2, title: '문서' }}>
          <DocumentRows rows={docRows} onOpen={onDoc} busyKey={busyKey} />
          {open.payoff && docs.payoff ? <PayoffSlot slot={docs.payoffSlot} /> : null}
          {open.certificate && docs.certificate ? <CertificateSlot slot={docs.certificateSlot} /> : null}
          {docs.payoff && docs.certificate ? null : (
            <DocWaitTile which={docs.payoff ? 'certificate' : 'payoff'} otherMissing={false} wait={data.docsWait} />
          )}
          {pdfItems.length > 0 ? <PdfButtons items={pdfItems} linesBelow /> : null}
          <View style={styles.note}>
            <ClosedNote text={paidNote(list.installments)} />
          </View>
        </StepCard>
      </>
    );
  } else if (contract.status === 'CANCELLED') {
    const record = endedRecord(contract.status, contract.closedAt, amount);
    plates = (
      <>
        <StepCard header={{ index: 1, total: 2, title: '취소된 약속' }}>
          <ClosedCard
            tone="quiet"
            top={cancelledCardDate(contract.closedAt)}
            peerName={data.peerName}
            peerLoginId={peerLoginId}
            amount={record.amount ?? ''}
            under="안 보냄"
            bars={null}
            pill={record.pill}
            foot={null}
          />
          <EndedBand title={'서명한 뒤 돈을 보내기 전에\n취소됐어요'} sub="돈이 오가지 않아 갚을 돈이 없어요" />
          <EndedRecordTile peerName={data.peerName} peerLoginId={peerLoginId} amount={record.amount} dateLabel={record.dateLabel} date={record.date} pill={record.pill} />
        </StepCard>
        <StepCard header={{ index: 2, total: 2, title: '문서' }}>
          {docRows.length > 0 ? <DocumentRows rows={docRows} onOpen={onDoc} busyKey={busyKey} /> : null}
          <View style={styles.note}>
            <ClosedNote text={CANCELLED_NOTE} />
          </View>
        </StepCard>
      </>
    );
  } else {
    const record = endedRecord(contract.status, contract.closedAt, amount);
    plates = (
      <StepCard header={{ index: 1, total: 1, title: '남은 기록' }}>
        <EndedBand title={endedBand(contract.offersPurgeAt, closedListToday())} />
        <EndedRecordTile peerName={data.peerName} peerLoginId={peerLoginId} amount={record.amount} dateLabel={record.dateLabel} date={record.date} pill={record.pill} />
        <View style={styles.note}>
          <ClosedNote text={ENDED_NOTE} loose={false} />
        </View>
      </StepCard>
    );
  }

  return (
    <Page title={TITLE} footer={footer} onBack={links.back}>
      <View style={styles.content}>
        <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="peek" otterSide="right" otterCrop={OTTER_140_CROP} />
        <View style={styles.plates}>{plates}</View>
      </View>
      <PdfReceiveFailed
        visible={docs.payoffPdf.failed || docs.certificatePdf.failed || signedPdf.failed}
        busy={docs.payoffPdf.saving || docs.certificatePdf.saving || signedPdf.opening}
        onRetry={() => {
          if (docs.payoffPdf.failed) docs.payoffPdf.save();
          else if (docs.certificatePdf.failed) docs.certificatePdf.save();
          else signedPdf.retry();
        }}
        onClose={() => {
          docs.payoffPdf.closeFailed();
          docs.certificatePdf.closeFailed();
          signedPdf.closeFailed();
        }}
      />
      <BrokenPaper visible={signedPdf.broken} onClose={signedPdf.closeFailed} />
    </Page>
  );
}
