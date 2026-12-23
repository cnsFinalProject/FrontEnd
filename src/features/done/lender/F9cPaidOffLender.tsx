// F9c 완납, 빌려준 사람 화면, 주인 탁유진(13번, WBS 4.5.12)
// 피그마 12.20 F9c 2362:51(긴 화면 2362:54). 앱바 「완납」, 말풍선 「도윤님, 하린님이 모두 갚았어요 / 30만원 약속이⏎끝났어요」(만세 수달),
// 판 「모두 받았어요」(1 / 3): 약속 카드 + 회차별 영수증(「영수증 ›」 → 영수증, 뒤로 오면 여기), 판 「완납 확인서」(2 / 3): 미리보기 + PDF 저장,
// 판 「거래 내역 증명서」(3 / 3): 미리보기 + PDF 저장. 아래 고정 「끝난 약속 보기」(→ F9d) + 글자 버튼 「홈으로」.
// 상태: t1 토스트 「완납 확인서 PDF를 열었어요」(결정 7), a1 PDF 저장 실패, a2 불러오지 못함(ClosedFallback), b1 PDF 만드는 중,
// b2 확인서가 아직 목록에 없음(기다림 타일, 3초마다 문서 목록 다시 읽기, 결정 19). 두 문서는 따로 보여 하나만 있으면 그 문서는 미리보기와 버튼.
// 30초(10번) 안에 안 나오면 「확인서가 아직 안 나왔어요」 + 「다시 불러오기」(가안).
// 값(금액, 회차, 날짜, 문서 번호)은 서버 값이고 글은 domain/closed 가 고른다. 이자, 지연손해금 줄과 계좌, QR 은 없다(결정 20).

import { View } from 'react-native';

import { paidOffBubble } from '@/domain/closed';
import type { Contract } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { ClosedFallback } from '../shared/ClosedFallback';
import { HANDS_UP_CROP, styles } from '../shared/closed.styles';
import { PdfSaveFailed } from '../shared/F9Closed.dialogs';
import { useClosedData } from '../shared/hooks/useClosedData';
import { useClosedLinks } from '../shared/hooks/useClosedLinks';
import { usePaidOffDocs } from '../shared/hooks/usePaidOffDocs';
import { ClosedFooter } from '../shared/parts/ClosedParts';
import { CertificateBlock, PaidOffSummary, PayoffBlock } from '../shared/parts/PaidOffPlates';

const TITLE = '완납';

export function F9cPaidOffLender({ contract }: { contract: Contract }) {
  const data = useClosedData(contract, { installments: true, waitDocs: true });
  const docs = usePaidOffDocs(contract.contractId, data.documents.data?.items, data.people);
  const links = useClosedLinks(contract.contractId);
  const list = data.installments.data;

  // 문서를 읽다 약속 전체를 볼 수 없다고 오면(docs.blocked) 예전 내용이 남아 있어도 a2 를 먼저 그린다
  const blocked = data.blocked ?? docs.blocked;
  if (blocked || data.failed || !data.ready || !list) {
    return <ClosedFallback screen="F9c" error={blocked ?? data.failed} onRetry={data.retry} retrying={data.retrying} onBack={links.back} />;
  }

  const bubble = paidOffBubble('lender', data.myName, data.peerName, list.principal);
  const footer = <ClosedFooter primary={{ label: '끝난 약속 보기', onPress: links.closedList }} quiet={{ label: '홈으로', onPress: links.home }} />;

  return (
    <Page title={TITLE} footer={footer} onBack={links.back}>
      <View style={styles.content}>
        <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="handsUp" otterSide="right" otterCrop={HANDS_UP_CROP} />
        <View style={styles.plates}>
          <PaidOffSummary
            contract={contract}
            list={list}
            people={{ lender: data.people.lender.name, borrower: data.people.borrower.name, peer: data.peerName }}
            header={{ index: 1, total: 3, title: '모두 받았어요' }}
            onReceipt={(label) => links.receipt(label, 'paid')}
          />
          <StepCard header={{ index: 2, total: 3, title: '완납 확인서' }}>
            <PayoffBlock docs={docs} wait={data.docsWait} />
          </StepCard>
          <StepCard header={{ index: 3, total: 3, title: '거래 내역 증명서' }}>
            <CertificateBlock docs={docs} wait={data.docsWait} />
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
