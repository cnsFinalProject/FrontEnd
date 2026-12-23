// F9c 완납 판 조각(빌려준 사람, 빌린 사람 같이 씀), 주인 탁유진(13번)
// 판 1 「모두 받았어요」(빌린 사람 「모두 갚았어요」): 약속 카드(두 사람 이름 원 + 「같은 완납 확인서를 받아요」) + 회차별 영수증.
// 완납 확인서, 거래 내역 증명서 미리보기와 PDF 버튼, 확인서가 아직 없을 때(b2) 기다림 타일.
// 두 문서는 따로 본다: 하나만 목록에 있으면 그 문서는 미리보기와 PDF 버튼, 없는 쪽만 기다림 타일(DocWaitTile).
// 기다림이 멈추면(한도, 실패) 그 자리에 글 + 「다시 불러오기」(가안, domain docWaitText).
// 미리보기 자리(PayoffSlot, CertificateSlot)는 내용을 읽는 중이면 도는 표시, 읽지 못하면 「문서를 불러오지 못했어요」 + 「다시 불러오기」(가안).

import type { ReactNode } from 'react';
import { View } from 'react-native';

import { closedCard, closedReceiptRows, docWaitText, receiptTileTitle, type CertificateView, type DocWaitState, type PayoffView } from '@/domain/closed';
import type { Contract, InstallmentList } from '@/types';
import { StepCard } from '@/ui/StepCard';

import { InstallmentLedger } from '../../../contract/shared/parts/InstallmentLedger';
import type { DocSlot, usePaidOffDocs } from '../hooks/usePaidOffDocs';
import { ClosedCard } from './ClosedCard';
import { DocFailedTile, DocLoadingTile, PdfButtons, RetryTile, WaitingTile } from './ClosedParts';
import { CertificatePreview, PayoffPreview } from './PaidOffCertificate';
import { styles } from '../closed.styles';

type Docs = ReturnType<typeof usePaidOffDocs>;

/** 확인서 기다리기 상태와 「다시 불러오기」(useClosedData docsWait) */
export type DocsWait = { state: DocWaitState; retry: () => void; retrying: boolean };

/**
 * 아직 목록에 없는 문서 자리. 기다리는 중이면 기다림 타일(otter 면 수달 있는 큰 타일, 피그마 b2), 멈추면 글 + 「다시 불러오기」.
 * otherMissing: 다른 문서도 아직 없다(증명서 글 「증명서도 …」)
 */
export function DocWaitTile({ which, otherMissing, wait, otter = false }: { which: 'payoff' | 'certificate'; otherMissing: boolean; wait: DocsWait; otter?: boolean }) {
  const text = docWaitText(which, otherMissing, wait.state);
  if (text.sub === null) return <RetryTile title={text.title} onRetry={wait.retry} retrying={wait.retrying} />;
  return <WaitingTile otter={otter} title={text.title} sub={text.sub} />;
}

/** 판 1: 약속 카드 + 회차별 영수증 */
export function PaidOffSummary({
  contract,
  list,
  people,
  header,
  onReceipt,
}: {
  contract: Contract;
  list: InstallmentList;
  people: { lender: string; borrower: string; peer: string | null };
  header: { index: number; total: number; title: string };
  onReceipt: (label: string) => void;
}) {
  const lender = contract.me === 'lender';
  const card = closedCard(contract, list, 'paid');
  return (
    <StepCard header={header}>
      <ClosedCard
        tone={lender ? 'lend' : 'repay'}
        top={card.period}
        peerName={people.peer}
        amount={card.amount}
        under={card.doneText}
        bars={card}
        pill={{ text: '완납', tone: 'done' }}
        faces={[people.lender, people.borrower].filter(Boolean)}
        foot="같은 완납 확인서를 받아요"
      />
      <InstallmentLedger
        title={receiptTileTitle(list.installments)}
        rows={closedReceiptRows(list.installments, contract.me)}
        onReceipt={(row) => onReceipt(row.label)}
      />
    </StepCard>
  );
}

/** 완납 확인서 PDF 버튼(F9c b1: 만드는 중이면 흐리게 + 「PDF를 만드는 중이에요」) */
export function payoffButton(docs: Docs) {
  return {
    key: 'payoff',
    label: '완납 확인서 PDF 저장',
    generating: docs.payoffPdf.generating,
    saving: docs.payoffPdf.saving,
    onPress: docs.payoffPdf.save,
    makingLine: 'PDF를 만드는 중이에요',
  };
}

export function certificateButton(docs: Docs) {
  return {
    key: 'certificate',
    label: '거래 내역 증명서 PDF 저장',
    generating: docs.certificatePdf.generating,
    saving: docs.certificatePdf.saving,
    onPress: docs.certificatePdf.save,
    makingLine: 'PDF를 만드는 중이에요',
  };
}

/** 미리보기 자리 하나: 내용, 읽는 중, 읽지 못함 */
function SlotView<V>({ slot, render }: { slot: DocSlot<V>; render: (view: V) => ReactNode }) {
  if (slot.kind === 'ready') return <>{render(slot.view)}</>;
  if (slot.kind === 'failed') return <DocFailedTile onRetry={slot.retry} retrying={slot.retrying} />;
  return <DocLoadingTile />;
}

export function PayoffSlot({ slot }: { slot: DocSlot<PayoffView> }) {
  return <SlotView slot={slot} render={(view) => <PayoffPreview view={view} />} />;
}

export function CertificateSlot({ slot }: { slot: DocSlot<CertificateView> }) {
  return <SlotView slot={slot} render={(view) => <CertificatePreview view={view} />} />;
}

/** 확인서 판 안: 목록에 아직 없으면(b2) 큰 기다림 타일, 있으면 미리보기 자리 + PDF 버튼 */
export function PayoffBlock({ docs, wait, withButton = true }: { docs: Docs; wait: DocsWait; withButton?: boolean }) {
  if (!docs.payoff) return <DocWaitTile which="payoff" otherMissing={!docs.certificate} wait={wait} otter />;
  return (
    <View style={styles.block}>
      <PayoffSlot slot={docs.payoffSlot} />
      {withButton ? <PdfButtons items={[payoffButton(docs)]} /> : null}
    </View>
  );
}

/** 증명서 판 안: 목록에 아직 없으면 작은 기다림 타일(확인서도 없으면 피그마 b2 「증명서도 만들고 있어요」), 있으면 미리보기 자리 + PDF 버튼 */
export function CertificateBlock({ docs, wait, withButton = true }: { docs: Docs; wait: DocsWait; withButton?: boolean }) {
  if (!docs.certificate) return <DocWaitTile which="certificate" otherMissing={!docs.payoff} wait={wait} />;
  return (
    <View style={styles.block}>
      <CertificateSlot slot={docs.certificateSlot} />
      {withButton ? <PdfButtons items={[certificateButton(docs)]} /> : null}
    </View>
  );
}
