// F9c 완납, 빌린 사람 화면, 주인 탁유진(13번, WBS 4.5.12)
// 피그마 12.20 F9c 하린님 쪽 2362:361. 앱바 「완납」, 말풍선 「하린님, 도윤님께 모두 갚았어요 / 30만원 약속을⏎끝냈어요」(만세 수달),
// 판 「모두 갚았어요」(1 / 2): 약속 카드(살구) + 회차별 영수증(「1/31(일)에 갚음」), 판 「완납 확인서와 거래 내역 증명서」(2 / 2): 접힌 문서 두 줄
// (「보기 ›」를 누르면 그 문서 미리보기를 줄 아래에 펼치고 다시 누르면 접음, 빌려준 사람 판 2, 3 과 같은 미리보기) + 「도윤님과 같은 문서예요」
// + PDF 저장 두 버튼. 아래 고정 「끝난 약속 보기」(→ F9d, 결정 3: 피그마 메모의 F9e 대신 두 역할 같게) + 「홈으로」.
// 상태는 빌려준 사람 화면과 같다(t1, a1, a2, b1, b2). b2 는 판 2 자리에 큰 기다림 타일 하나(피그마에 빌린 사람 b2 는 없어 빌려준 사람 판 2 모양).
// 한 문서만 목록에 있으면 그 문서 줄과 PDF 버튼만 그리고 없는 문서는 작은 기다림 타일. 기다림이 멈추면 「…아직 안 나왔어요」 + 「다시 불러오기」(가안).

import { useState } from 'react';
import { View } from 'react-native';

import { paidOffBubble } from '@/domain/closed';
import { callName } from '@/domain/people';
import type { Contract } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { ClosedFallback, PAID_BORROWER_HEADER } from '../shared/ClosedFallback';
import { HANDS_UP_CROP, styles } from '../shared/closed.styles';
import { PdfSaveFailed } from '../shared/F9Closed.dialogs';
import { useClosedData } from '../shared/hooks/useClosedData';
import { useClosedLinks } from '../shared/hooks/useClosedLinks';
import { usePaidOffDocs } from '../shared/hooks/usePaidOffDocs';
import { ClosedFooter, PdfButtons } from '../shared/parts/ClosedParts';
import { DocumentRows } from '../shared/parts/DocumentRows';
import { CertificateSlot, certificateButton, DocWaitTile, PaidOffSummary, payoffButton, PayoffSlot } from '../shared/parts/PaidOffPlates';

const TITLE = '완납';

export function F9cPaidOffBorrower({ contract }: { contract: Contract }) {
  const data = useClosedData(contract, { installments: true, waitDocs: true });
  const docs = usePaidOffDocs(contract.contractId, data.documents.data?.items, data.people);
  const links = useClosedLinks(contract.contractId);
  const [open, setOpen] = useState<{ payoff: boolean; certificate: boolean }>({ payoff: false, certificate: false });
  const list = data.installments.data;

  // 문서를 읽다 약속 전체를 볼 수 없다고 오면(docs.blocked) 예전 내용이 남아 있어도 a2 를 먼저 그린다
  const blocked = data.blocked ?? docs.blocked;
  if (blocked || data.failed || !data.ready || !list) {
    return <ClosedFallback screen="F9c" error={blocked ?? data.failed} onRetry={data.retry} retrying={data.retrying} header={PAID_BORROWER_HEADER} onBack={links.back} />;
  }

  const bubble = paidOffBubble('borrower', data.myName, data.peerName, list.principal);
  const footer = <ClosedFooter primary={{ label: '끝난 약속 보기', onPress: links.closedList }} quiet={{ label: '홈으로', onPress: links.home }} />;
  // 목록에 있는 문서만 줄로 그린다. 없는 문서는 그 자리에 기다림 타일(둘 다 없으면 피그마 b2 큰 타일 하나)
  const rows = [
    docs.payoff ? { key: 'payoff', title: '완납 확인서', docNo: docs.payoff.docNo, pill: null, desc: null } : null,
    docs.certificate ? { key: 'certificate', title: '거래 내역 증명서', docNo: docs.certificate.docNo, pill: null, desc: null } : null,
  ].filter((row) => row !== null);
  const buttons = [docs.payoff ? payoffButton(docs) : null, docs.certificate ? certificateButton(docs) : null].filter((item) => item !== null);
  const toggle = (key: string) => setOpen((now) => (key === 'payoff' ? { ...now, payoff: !now.payoff } : { ...now, certificate: !now.certificate }));

  return (
    <Page title={TITLE} footer={footer} onBack={links.back}>
      <View style={styles.content}>
        <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="handsUp" otterSide="right" otterCrop={HANDS_UP_CROP} />
        <View style={styles.plates}>
          <PaidOffSummary
            contract={contract}
            list={list}
            people={{ lender: data.people.lender.name, borrower: data.people.borrower.name, peer: data.peerName }}
            header={PAID_BORROWER_HEADER}
            onReceipt={(label) => links.receipt(label, 'paid')}
          />
          <StepCard header={{ index: 2, total: 2, title: '완납 확인서와 거래 내역 증명서' }}>
            {docs.payoff || docs.certificate ? (
              <>
                <DocumentRows rows={rows} onOpen={toggle} foot={data.peerName ? `${callName(data.peerName)}님과 같은 문서예요` : null} />
                {open.payoff && docs.payoff ? <PayoffSlot slot={docs.payoffSlot} /> : null}
                {open.certificate && docs.certificate ? <CertificateSlot slot={docs.certificateSlot} /> : null}
                {docs.payoff ? null : <DocWaitTile which="payoff" otherMissing={false} wait={data.docsWait} />}
                {docs.certificate ? null : <DocWaitTile which="certificate" otherMissing={false} wait={data.docsWait} />}
                <PdfButtons items={buttons} />
              </>
            ) : (
              <DocWaitTile which="payoff" otherMissing wait={data.docsWait} otter />
            )}
          </StepCard>
        </View>
      </View>
      <PdfSaveFailed kind="payoff" visible={docs.payoffPdf.failed} onRetry={docs.payoffPdf.save} onClose={docs.payoffPdf.closeFailed} busy={docs.payoffPdf.saving} />
      <PdfSaveFailed
        kind="certificate"
        visible={docs.certificatePdf.failed}
        onRetry={docs.certificatePdf.save}
        onClose={docs.certificatePdf.closeFailed}
        busy={docs.certificatePdf.saving}
      />
    </Page>
  );
}
