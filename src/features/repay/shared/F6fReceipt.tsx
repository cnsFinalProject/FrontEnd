// F6f 영수증(갚은 사람), F5a s2~s4 영수증(받은 사람) 공통 화면, 주인 탁유진
// 피그마 12.20 F6f 2327:41, 12.18 F5a 2204:126(같은 틀, 12.20 결정). 주소 /contract/[id]/receipt/[no] 의 no 는 회차 이름(「2-1」).
// 약속(API-CTR-02)으로 내 역할을, 문서 목록(API-DOC-02)으로 그 회차 영수증을 찾고, 문서(API-DOC-03)로 내용과 PDF 주소를 읽는다.
// 갚은 사람은 앱바 「영수증」 + 머리 말풍선 「하린님이 갚은 영수증이에요 / 도윤님께⏎17만원 갚았어요」(F6f),
// 받은 사람은 앱바 「받을 약속」에 말풍선 없이 판만(F5a, 12-21 사용자 결정). 판 「1회차 영수증 1 / 2」, 아래 고정 「PDF 저장」 + 「회차 원장 보기」(→ 약속 상세).
// 앱바 뒤로는 연 화면으로, 돌아갈 곳이 없으면 그 약속 상세로(알림이나 주소로 바로 들어와도 뒤로 버튼이 늘 보이게). 「회차 원장 보기」는 늘 약속 상세로.
// 상태: b2 PDF 만드는 중(흰 버튼 흐림 「PDF 만드는 중」), a1 불러오지 못함, a2 볼 수 없음(DetailFallback), a3 PDF 저장 실패, 토스트 「영수증 PDF를 저장했어요」.

import { router } from 'expo-router';
import { View } from 'react-native';

import { useContract, useInstallments } from '@/api/contract';
import { apiError } from '@/api/client';
import { useContractDocuments } from '@/api/document';
import { receiptBubble, receiptContractNote, receiptOf, receiptView } from '@/domain/contractDetail';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { roleText } from '@/ui/roleText';
import { Sheet } from '@/ui/Sheet';
import { StepCard } from '@/ui/StepCard';

import { DetailFallback } from '../../contract/shared/DetailFallback';
import { styles } from './F6fReceipt.styles';
import { useReceiptPdf } from './hooks/useReceiptPdf';
import { ReceiptCard } from './parts/ReceiptCard';

/** 갚은 사람 앱바 제목, 불러오기 전 제목 */
const TITLE = '영수증';

/** 문서 목록에 그 회차 영수증이 없을 때(아직 발급 전이거나 주소가 잘못됨) */
const NO_RECEIPT = apiError('DOCUMENT_NOT_FOUND', '영수증을 찾을 수 없어요.', 404);

type Props = { contractId: number | undefined; label: string | undefined };

export function F6fReceipt({ contractId, label }: Props) {
  const go = useNavigateOnce();
  const contract = useContract(contractId, { networkMode: 'always' });
  const documents = useContractDocuments(contractId);
  const installments = useInstallments(contractId, { networkMode: 'always' });
  const found = label ? receiptOf(documents.data?.items, label) : null;
  const pdf = useReceiptPdf(found?.item.documentId);
  const detail = pdf.query.data;

  if (!contract.data || !detail || !found) {
    const missing = contractId === undefined || !label || (documents.data !== undefined && !found);
    const failed = [contract, documents, pdf.query].find((query) => query.isError);
    const error = contractId === undefined ? NO_RECEIPT : failed ? failed.error : missing ? NO_RECEIPT : null;
    const retry = () => {
      if (contract.isError) void contract.refetch();
      if (documents.isError || missing) void documents.refetch();
      if (pdf.query.isError) void pdf.query.refetch();
    };
    const retrying = contract.isFetching || documents.isFetching || pdf.query.isFetching;
    return <DetailFallback title={TITLE} error={error} onRetry={retry} retrying={retrying} />;
  }

  const role = contract.data.me;
  const view = receiptView(detail.content, found.item.docNo, role, receiptContractNote(detail.content.contractNo, documents.data?.items));
  const lender = role === 'lender';
  const bubble = lender ? null : receiptBubble(detail.content, installments.data?.paid ?? null);
  const detailHref = { pathname: '/contract/[id]', params: { id: String(contractId) } } as const;
  // 「회차 원장 보기」: 스택에 그 약속 상세가 있으면 그리로 돌아가고(사이 화면은 닫힘), 없으면 상세를 연다
  const toLedger = () => go(() => router.dismissTo(detailHref));
  // 앱바 뒤로: 연 화면(약속 상세, 들어옴, 완납 등)으로 돌아가고, 알림이나 주소로 바로 들어왔으면 그 약속 상세로
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(detailHref);
  };

  const footer = (
    <View style={styles.buttons}>
      <View style={styles.pdfButton}>
        <Button
          kind="white"
          compact
          label={pdf.generating ? 'PDF 만드는 중' : 'PDF 저장'}
          onPress={pdf.save}
          busy={pdf.saving}
          faded={pdf.generating}
          accessibilityHint={pdf.generating ? '영수증 내용은 지금 볼 수 있어요' : undefined}
        />
      </View>
      <View style={styles.ledgerButton}>
        <Button label="회차 원장 보기" onPress={toLedger} />
      </View>
    </View>
  );

  return (
    <Page title={lender ? roleText.lender.detailTitle : TITLE} footer={footer} onBack={goBack}>
      <View style={styles.content}>
        {bubble ? <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="glassesRead" otterSide="right" /> : null}
        <StepCard header={{ index: found.index, total: found.total, title: view.title }} title={view.headline}>
          <ReceiptCard view={view} />
        </StepCard>
      </View>
      <Sheet
        visible={pdf.failed}
        tone="warn"
        title="영수증 PDF를 저장하지 못했어요"
        body={'영수증 내용은 그대로 볼 수 있어요.\n잠시 뒤 다시 저장해 주세요.'}
        primary={{ label: '다시 저장하기', onPress: pdf.save, busy: pdf.saving }}
        secondary={{ label: '닫기', onPress: pdf.closeFailed }}
        onClose={pdf.closeFailed}
      />
    </Page>
  );
}
