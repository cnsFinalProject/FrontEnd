// F6f 영수증(갚은 사람), F5a s2~s4 영수증(받은 사람) 공통 화면, 주인 탁유진
// 피그마 12.20 F6f 2327:41, 12.18 F5a 2204:126(같은 틀, 12.20 결정). 주소 /contract/[id]/receipt/[no] 의 no 는 회차 이름(「2-1」).
// 약속(API-CTR-02)으로 내 역할을, 문서 목록(API-DOC-02)으로 그 회차 영수증을 찾고, 문서(API-DOC-03)로 내용과 PDF 주소를 읽는다.
// 갚은 사람은 앱바 「영수증」 + 머리 말풍선 「하린님이 갚은 영수증이에요 / 도윤님께⏎17만원 갚았어요」(F6f),
// 받은 사람은 앱바 「받을 약속」에 말풍선 없이 판만(F5a, 12-21 사용자 결정). 판 「1회차 영수증 1 / 2」, 아래 고정 「PDF 저장」 + 「회차 원장 보기」(→ 약속 상세).
// 앱바 뒤로는 연 화면으로, 돌아갈 곳이 없으면 그 약속 상세로(알림이나 주소로 바로 들어와도 뒤로 버튼이 늘 보이게). 「회차 원장 보기」는 늘 약속 상세로.
// 상태: b2 PDF 만드는 중(흰 버튼 흐림 「PDF 만드는 중」), a1 불러오지 못함, a2 볼 수 없음(DetailFallback), a3 PDF 저장 실패,
// 토스트 「영수증 PDF를 열었어요」(피그마는 저장했어요, 12-21 사용자 결정으로 열었어요).
// 무엇을 그릴지는 receiptGate 가 고른다. 읽기 가운데 하나라도 볼 수 없음(403, 404)으로 끝나면 예전 data 가 남아 있어도 a2 가 먼저다.
// 캐시의 문서 목록에 그 회차 영수증이 없으면 문서 목록과 회차 목록을 한 번씩 다시 읽는다(그동안 빈 틀, 인터넷이 끊기면 a1).
// 다시 읽어도 없고 그 약속에 있는 회차면(아직 안 갚은 회차 등) 「아직 영수증이 없어요」(피그마에 없는 화면, 12-21 사용자 결정 가안 글,
// 「약속 보기」 → 그 약속 상세). 회차 이름이 없거나 그 약속에 없는 회차(대체된 회차 포함)인 잘못된 주소는 a2 다.
// 목록에 아직 없어도 그 회차에 영수증 번호(receiptDocumentId)가 있으면 그 문서(API-DOC-03)를 바로 읽어 그린다
// (들어옴 F5b 가 그 번호로 「영수증 보기」를 보인 뒤 목록이 늦을 때, PR #65 코드래빗). 대체된 회차의 번호는 쓰지 않는다.
// 한 번에 갚는 약속(살아 있는 회차가 하나, 서버 회차 목록)을 갚은 사람이 보면 피그마 12.20 F6b s5(2333:148): 판 「완납 영수증」, 큰 글 「5만원 다 갚았어요」,
// 회차 「한 번에 갚기」, 「갚은 뒤 남은 돈 0원 완납」(글은 domain receiptView). 약속이 완납(COMPLETED)이면 오른쪽 버튼은 「끝난 약속 보기」(→ F9e
// /contract/[id]/done)이고 앱바 뒤로는 홈(11번 결정). PDF 토스트와 「PDF 만드는 중」은 다른 영수증과 같다.
// 회차는 모두 PAID 인데 약속이 아직 상환 중이면(완납 EVT-09 가 늦음) 갚기 s4 와 같이(completePollOn) 3초마다 10번까지 약속을 다시 읽고,
// 그동안은 판 제목 「한 번에 갚기 영수증」과 「회차 원장 보기」, 완납이 되면 「완납 영수증」과 「끝난 약속 보기」로 같이 바꾼다.
// 끝난 약속(13번 F9c 완납, F9e 끝난 약속 상세)의 「영수증 ›」으로 열면 주소에 from(paid, closed)이 붙는다. 그때는 앱바 뒤로, 안드로이드 뒤로,
// 오른쪽 버튼이 모두 연 화면으로 돌아간다(완납 영수증도 홈으로 가지 않음, 결정 8). 오른쪽 버튼 글은 가는 곳에 맞춰 F9c 면 「완납 확인서 보기」,
// F9e 면 「끝난 약속 보기」(가안).
// 돌아갈 화면이 없으면(주소로 바로 들어옴) 그 끝난 약속 화면을 연다. 읽는 중(빈 틀)과 정상 화면의 뒤로가 같다(PR #83 코드래빗).
// 알림함(16번)에서 열었으면(from inbox) 뒤로만 알림함이고, 오른쪽 버튼은 from 이 없을 때와 같다.
// 불러오지 못함, 볼 수 없음은 알림창(Modal)이 화면을 덮어 앱바와 안드로이드 뒤로가 눌리지 않고 「홈으로」만 된다.

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, View } from 'react-native';

import { useContract, useInstallments } from '@/api/contract';
import { apiError } from '@/api/client';
import { useContractDocuments } from '@/api/document';
import { isOneShot, receiptBubble, receiptContractNote, receiptOf, receiptView } from '@/domain/contractDetail';
import { COMPLETE_POLL_MS, completePollOn } from '@/domain/moneyIn';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { roleText } from '@/ui/roleText';
import { StepCard } from '@/ui/StepCard';

import { DetailFallback } from '../../contract/shared/DetailFallback';
import { goDone, goHome } from '../../contract/shared/hooks/useDetailLinks';
import { A3PdfFailed, NoReceiptYet } from './F6fReceipt.dialogs';
import { styles } from './F6fReceipt.styles';
import { useReceiptPdf } from './hooks/useReceiptPdf';
import { ReceiptCard } from './parts/ReceiptCard';
import { receiptFound, receiptGate, receiptIdOf, receiptRecheck } from './receiptGate';

/** 갚은 사람 앱바 제목, 불러오기 전 제목 */
const TITLE = '영수증';

/** 주소가 잘못됨(약속 번호, 회차 이름이 없거나 그 약속에 없는 회차): 없는 영수증과 같이 a2 */
const NO_RECEIPT = apiError('DOCUMENT_NOT_FOUND', '영수증을 찾을 수 없어요.', 404);

/** 영수증을 연 화면: paid = F9c 완납, closed = F9e 끝난 약속 상세(13번), inbox = F9a/F9b 알림함(16번) */
export type ReceiptFrom = 'paid' | 'closed' | 'inbox';

type Props = {
  contractId: number | undefined;
  label: string | undefined;
  /** 끝난 약속이나 알림함에서 열었으면 그 화면. 없으면 지금 그대로 */
  from?: ReceiptFrom;
};

export function F6fReceipt({ contractId, label, from }: Props) {
  const go = useNavigateOnce();
  // 들어올 때는 캐시가 새것이어도 회차와 약속을 한 번 더 읽는다(다른 기기에서 갚은 뒤 30초 안에 열면 옛 「상환 중」 약속이나
  // 옛 SCHEDULED 회차 캐시가 다시 읽기와 아래 완납 기다리기를 막아 「한 번에 갚기 영수증」이 남던 것, PR #71 코드래빗)
  const installments = useInstallments(contractId, { networkMode: 'always', refetchOnMount: 'always' });
  // 한 번에 갚는 약속을 다 갚았는데 약속이 아직 상환 중이면 완납이 될 때까지 다시 읽는다(갚은 사람만, 이 화면을 연 뒤 10번까지)
  const contractReadsAtOpen = useRef<number | null>(null);
  const contract = useContract(contractId, {
    networkMode: 'always',
    refetchOnMount: 'always',
    refetchInterval: (query) => {
      const reads = query.state.dataUpdateCount;
      contractReadsAtOpen.current ??= reads;
      const list = installments.data?.installments;
      const waiting =
        query.state.data?.me === 'borrower' &&
        isOneShot(list ?? []) &&
        completePollOn({ status: query.state.data.status, installments: list, contractFailed: query.state.status === 'error', tries: reads - contractReadsAtOpen.current });
      return waiting ? COMPLETE_POLL_MS : false;
    },
  });
  const documents = useContractDocuments(contractId);
  const listed = label ? receiptOf(documents.data?.items, label) : null;
  // 목록에 아직 없으면 그 회차의 영수증 번호로 문서를 바로 읽는다(대체된 회차는 빼고)
  const receiptId = listed ? undefined : receiptIdOf(installments.data?.installments, label);
  const pdf = useReceiptPdf(contractId, listed?.item.documentId ?? receiptId);
  const detail = pdf.query.data;
  const found = listed ?? (label && receiptId !== undefined ? receiptFound(documents.data?.items, label, detail?.document) : null);
  const reads = { contractId, label, found: found !== null, byId: receiptId !== undefined, contract, documents, installments, pdf: pdf.query };
  const gate = receiptGate(reads);
  // 캐시의 목록에 그 회차 영수증이 없으면, 이 화면을 연 뒤 문서 목록과 회차 목록을 한 번씩 읽고 나서 판단한다(isFetchedAfterMount)
  const recheck = receiptRecheck(reads);
  const { refetch: refetchDocuments } = documents;
  const { refetch: refetchInstallments } = installments;
  useEffect(() => {
    if (recheck.documents) void refetchDocuments();
  }, [recheck.documents, refetchDocuments]);
  useEffect(() => {
    if (recheck.installments) void refetchInstallments();
  }, [recheck.installments, refetchInstallments]);

  const detailHref = { pathname: '/contract/[id]', params: { id: String(contractId) } } as const;
  // 「회차 원장 보기」, 「약속 보기」: 스택에 그 약속 상세가 있으면 그리로 돌아가고(사이 화면은 닫힘), 없으면 상세를 연다
  const toLedger = () => go(() => router.dismissTo(detailHref));
  // 끝난 약속이나 알림함에서 열었으면 그 화면으로 돌아간다. 돌아갈 곳이 없으면 그 화면을 연다(결정 8)
  const toOpener = useCallback(() => {
    if (router.canGoBack()) router.back();
    else if (from === 'inbox') router.replace('/(tabs)/inbox');
    // 약속 번호가 잘못된 주소는 열 끝난 약속이 없다
    else if (contractId === undefined) goHome();
    else router.replace({ pathname: '/contract/[id]/done', params: from === 'paid' ? { id: String(contractId), view: 'paid' } : { id: String(contractId) } });
  }, [contractId, from]);

  // F6b s5: 한 번에 갚는 약속을 다 갚아 끝났으면(약속 COMPLETED, 서버 값) 「끝난 약속 보기」와 뒤로 홈. 빌려준 사람 영수증은 그대로
  const oneShot = isOneShot(installments.data?.installments ?? []);
  const ended = gate.kind === 'receipt' && contract.data?.me === 'borrower' && oneShot && contract.data.status === 'COMPLETED';
  // 안드로이드 뒤로 키도 앱바 뒤로와 같다: 끝난 약속 화면에서 열었으면 그 화면으로(읽는 중에도), 아니고 다 갚아 끝난 약속이면 홈으로.
  // 그 밖에는 기기 기본 동작 그대로
  const homeOnBack = ended && !from;
  useFocusEffect(
    useCallback(() => {
      if (!from && !homeOnBack) return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (from) toOpener();
        else go(goHome);
        return true;
      });
      return () => sub.remove();
    }, [from, homeOnBack, toOpener, go]),
  );

  if (gate.kind !== 'receipt' || !contract.data || !detail || !found) {
    // 볼 수 없음(403, 404)과 잘못된 주소는 a2, 그 밖의 실패는 a1(DetailFallback 이 오류 코드로 고른다)
    const error = gate.kind === 'badAddress' ? NO_RECEIPT : gate.kind === 'cannotSee' || gate.kind === 'failed' ? gate.error : null;
    const retry = () => {
      if (contract.isError) void contract.refetch();
      if (documents.isError) void documents.refetch();
      if (installments.isError) void installments.refetch();
      if (pdf.query.isError) void pdf.query.refetch();
    };
    const retrying = contract.isFetching || documents.isFetching || installments.isFetching || pdf.query.isFetching;
    return (
      <>
        <DetailFallback title={TITLE} error={error} onRetry={retry} retrying={retrying} onBack={from ? toOpener : undefined} />
        <NoReceiptYet visible={gate.kind === 'noReceipt'} onDetail={toLedger} />
      </>
    );
  }

  const role = contract.data.me;
  const view = receiptView(
    detail.content,
    found.item.docNo,
    role,
    receiptContractNote(detail.content.contractNo, documents.data?.items),
    oneShot ? { ended: contract.data.status === 'COMPLETED' } : false,
  );
  const lender = role === 'lender';
  const bubble = lender ? null : receiptBubble(detail.content, installments.data?.paid ?? null);
  const id = contract.data.contractId;
  // 앱바 뒤로: 연 화면(약속 상세, 들어옴, 완납 등)으로 돌아가고, 알림이나 주소로 바로 들어왔으면 그 약속 상세로
  const goBack = () => {
    if (from) toOpener();
    else if (ended) go(goHome);
    else if (router.canGoBack()) router.back();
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
        {from && from !== 'inbox' ? (
          // 끝난 약속에서 열었으면 그 화면으로 돌아가는 버튼. 글은 가는 곳 이름(가안, MISSING.md): F9c 는 들어오는 버튼과 같은 「완납 확인서 보기」,
          // F9e 는 한 번에 갚은 영수증이 F9e 로 갈 때 쓰는 「끝난 약속 보기」
          <Button label={from === 'paid' ? '완납 확인서 보기' : '끝난 약속 보기'} onPress={toOpener} />
        ) : ended ? (
          <Button label="끝난 약속 보기" onPress={() => go(() => goDone(id))} />
        ) : (
          <Button label="회차 원장 보기" onPress={toLedger} />
        )}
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
      <A3PdfFailed visible={pdf.failed} busy={pdf.saving} onRetry={pdf.save} onClose={pdf.closeFailed} />
    </Page>
  );
}
