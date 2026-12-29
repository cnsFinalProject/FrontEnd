// F4n 차용증 보기(두 사람 같음), 피그마 1208 프론트 F4n 1258:15446 s1 차용증 + s3 체결 기록 2027:23(12.16 A1), 주인 진성민
// 주소 /contract/[id]/sign/document. 약속 상세(F5a, F5c)의 차용증 「보기 ›」 등에서 온다. 기능명세 F-CTR-09, 19, 20, 21.
// 읽는 것: 약속(API-CTR-02), 문서 목록과 서명 기록(API-DOC-02), 지금 차용증(API-DOC-01 SIGNED), 오간 제안 수(API-CTR-17), 송금 기록 줄(API-TR-06), 바꾼 약속이면 변경 이력(API-CTR-33)과 회차(API-TR-03).
// 지금 차용증 = 두 사람이 서명한, 대체되지 않은 마지막 판. 갚는 중 바꾼 약속이면 새 차용증 보기(7n, change/shared/R7nNewDocument)로 그리고 칩으로 판을 고른다.
// 돈과 일정은 이 차용증의 조건(API-DOC-01 terms)으로만 그린다. 내려받기는 서버 downloadable 로만 연다(송금 전 잠김, 누르면 a1).
// PDF 를 만드는 중이면 3초마다 다시 읽고, 다 되면 토스트 「차용증 PDF가 준비됐어요」 + 「PDF 보기」. 「PDF 보기」는 같은 주소에 pdf 값(판 번호)을 붙여 뷰어(F4nPdfViewer)를 연다.
// 이 판만 없으면(DOCUMENT_NOT_FOUND, 옛 이름 VERSION_NOT_FOUND) 그 내용만 감추고 문서 목록을 다시 읽어 지금 판으로 간다. 보관한 PDF 가 서명한 원문과 다르면(DOCUMENT_INTEGRITY_FAILED) 내용과 PDF 를 감추고 그렇다고 알린다(가안).
// 약속을 볼 수 없음(403 등)이 읽기 하나라도 오면 예전 값이 있어도 새로 읽어 성공할 때까지 a2 다. 문서 목록을 새로 읽어도 차용증이 없으면 「아직 차용증이 없어요」.

import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { apiError } from '@/api/client';
import { changeKeys, useChangeHistory } from '@/api/change';
import { contractKeys, useInstallments } from '@/api/contract';
import { useContractDocuments } from '@/api/document';
import { fundKeys, useContractTransfers } from '@/api/fund';
import { useOfferRecord } from '@/api/negotiate';
import { hasChangedPaper, signedPapers } from '@/domain/changedPapers';
import { currentContractDocument } from '@/domain/contractDetail';
import { moneyText } from '@/domain/money';
import { connectText, hasUnsignedPaper, isLiveContract, isMaking, lockText, NEW_PAPER_WAITS, offersText, scheduleItems, signatureText } from '@/domain/signedPaper';
import { transferLine } from '@/domain/transferLog';
import { NEW_PAPER_TITLE, R7nNewDocument } from '@/features/change/shared/R7nNewDocument';
import { canShowPdf } from '@/lib/pdfFile';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Card } from '@/ui/Card';
import { InstallmentList } from '@/ui/InstallmentList';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { SumRow } from '@/ui/SumRow';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { toast } from '@/ui/toast';

import { DetailFallback } from '../../../contract/shared/DetailFallback';
import { useSeenRead } from '../../../done/shared/hooks/useSeenRead';
import { A1Locked, BrokenPaper, NotSignedYet, SaveFailed } from './F4nDocument.dialogs';
import { styles } from './F4nDocument.styles';
import { useSavePaper } from './hooks/useSavePaper';
import { usePaperBlock, usePaperContract, useReadOnArrival, useReadOnReturn, useSignedPaper } from './hooks/useSignedPaper';
import { PaperCard } from './parts/PaperCard';
import { RecordCard } from './parts/RecordCard';

const PAPER_TITLE = '차용증 보기';

/** 주소의 약속 번호가 잘못됨: 없는 약속과 같이 a2 */
const BAD_ADDRESS = apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
/** 목록에는 있는데 그 판이 없다고 함: 약속은 볼 수 있어 a2 가 아니라 a1 */
const NO_PAPER = new Error('NO_PAPER');

export function F4nDocument({ contractId }: { contractId: number | undefined }) {
  const router = useRouter();
  const go = useNavigateOnce();
  const focused = useIsFocused();
  const contract = usePaperContract(contractId);
  // 갓 서명했거나 새 차용증으로 바뀐 약속은 캐시의 문서 목록이 옛것일 수 있어 들어올 때 꼭 다시 읽는다
  const documents = useContractDocuments(contractId, { refetchOnMount: 'always' });
  const papers = signedPapers(documents.data?.items ?? []);
  const changed = hasChangedPaper(papers);
  const live = currentContractDocument(documents.data?.items ?? []);
  /** 7n 에서 고른 판. 한 번이라도 고르면 다른 판을 읽는 동안 화면을 닫지 않는다 */
  const [picked, setPicked] = useState<number | null>(null);
  const item = (picked === null ? undefined : papers.find((one) => one.version === picked)) ?? live;
  /** 「차용증」, 새 차용증이 지금 판이면 「새 차용증」 */
  const paperWord = changed && item === live ? '새 차용증' : '차용증';
  const version = item?.version ?? null;
  const paper = useSignedPaper(contractId, version, contract.data?.status);
  useReadOnReturn(contractId, version, changed);
  useReadOnArrival(contractId, contract.data?.status);
  const offers = useOfferRecord(contractId, item ? 'agreed' : null);
  // 송금 기록만 볼 수 없음(403, 404)으로 끝나도 새로 읽힐 때까지 그 줄을 감춘다. 통신 오류뿐이면 보이던 줄을 둔다
  const transfers = useSeenRead(useContractTransfers(contractId), fundKeys.transfers(contractId ?? 0));
  const saver = useSavePaper(contractId ?? 0, version, paperWord, changed);
  const { denied: paperDenied, stop } = usePaperBlock(contractId, version, { contract, documents, paper });
  const doc = stop ? undefined : paper.data;

  /** 그 판만 없다고 하면 문서 목록이 바뀐 것이라 목록도 다시 읽는다. 목록에서도 빠졌으면 지금 판으로 돌아간다 */
  const { refetch: rereadList } = documents;
  const gone = stop === 'gone' && !paperDenied;
  useEffect(() => {
    if (gone) void rereadList();
  }, [gone, version, rereadList]);
  const rereadPaper = () => {
    if (stop === 'gone') void rereadList();
    void paper.refetch();
  };

  const params = { id: String(contractId) };
  const openPdf = () => go(() => router.push({ pathname: '/contract/[id]/sign/document', params: { ...params, pdf: String(version) } }));
  const toDetail = () => go(() => router.dismissTo({ pathname: '/contract/[id]', params }));
  const goBack = () =>
    go(() => {
      if (router.canGoBack()) router.back();
      else if (contractId === undefined) router.dismissTo('/(tabs)/home');
      else router.replace({ pathname: '/contract/[id]', params });
    });

  // 7n 만 읽는 변경 이력과 회차도 볼 수 없음이면 화면을 감춘다. 통신 오류뿐이면 차용증의 조건만 그린다
  const changedId = changed ? contractId : undefined;
  const history = useSeenRead(useChangeHistory(changedId), changeKeys.history(contractId ?? 0));
  const installmentsRead = useInstallments(changedId, { networkMode: 'always', refetchOnMount: 'always' });
  const installments = useSeenRead(installmentsRead, contractKeys.installments(contractId ?? 0));
  /** 이 화면이 새로 읽은 회차만. 캐시의 옛 회차로는 그사이 낸 회차를 몰라 「남은 돈」이 틀릴 수 있다(7d 와 같음) */
  const freshInstallments = installmentsRead.isFetchedAfterMount && !installmentsRead.isError ? installments.data?.installments : undefined;
  const denied = paperDenied ?? (changed ? (history.denied ?? installments.denied) : null);

  // 이 화면이 보일 때 만드는 중을 본 그 판이 준비되면 한 번 알린다. 뷰어 등 다른 화면에서 준비된 것을 이미 봤거나 볼 수 없음(a2)이면 알리지 않는다
  const making = isMaking(doc);
  const ready = doc !== undefined && !making;
  /** 만드는 중을 본 판 번호 */
  const sawMaking = useRef<number | null>(null);
  const announce = useEffectEvent(() => toast(`${paperWord} PDF가 준비됐어요`, { action: { label: 'PDF 보기', onPress: openPdf } }));
  useEffect(() => {
    if (making && focused) sawMaking.current = version;
    if (!ready || sawMaking.current === null) return;
    const same = sawMaking.current === version;
    sawMaking.current = null;
    if (same && focused && !denied) announce();
  }, [making, ready, focused, version, denied]);

  const missing = documents.isSuccess && !item && documents.isFetchedAfterMount && !documents.isFetching;
  if (contractId === undefined || denied || !contract.data || !documents.data || !item || (doc === undefined && picked === null && !(changed && stop))) {
    // 차용증이 없던 옛 목록만 남고 다시 읽기가 실패했으면 그것도 못 읽은 것이다
    const reads = [contract, documents, paper].filter((read) => read.data === undefined || (read === documents && !item) || (read === paper && stop));
    const failed = reads.find((read) => read.isError && !(read === paper && stop))?.error;
    const error = contractId === undefined ? BAD_ADDRESS : (denied ?? failed ?? (stop === 'gone' ? NO_PAPER : null));
    // 서명한 원문과 다른 판은 다시 읽어도 같아 다른 읽기만 다시 한다
    const retry = () =>
      reads.forEach((read) => {
        if (read === paper && stop === 'broken') return;
        if (read === paper && (read.isError || stop)) rereadPaper();
        else if (read.isError) void read.refetch();
      });
    return (
      <>
        <DetailFallback title={changed ? NEW_PAPER_TITLE : PAPER_TITLE} error={error} onRetry={retry} retrying={reads.some((read) => read.isFetching)} onBack={goBack} />
        <NotSignedYet visible={missing && !error} onDetail={toDetail} />
        <BrokenPaper visible={focused && stop === 'broken' && !error} onDetail={toDetail} />
      </>
    );
  }

  const lock = doc && !doc.downloadable ? lockText(contract.data.status, doc.terms.amount, canShowPdf()) : null;
  const download = making ? { kind: 'making' as const } : lock ? { kind: 'locked' as const, line: lock.line } : { kind: 'open' as const };
  const waits = hasUnsignedPaper(documents.data.items);
  const record = (
    <RecordCard
      connect={connectText(contract.data)}
      signatures={signatureText(documents.data.signatureRecord ?? null, item)}
      offers={offersText(offers.data?.items, contract.data.myRole)}
      onHistory={() => go(() => router.push({ pathname: '/contract/[id]/negotiate/history', params }))}
      transfer={transferLine(transfers.data?.items)}
      onTransfers={() => go(() => router.push({ pathname: '/contract/[id]/fund/transfers', params }))}
    />
  );
  const dialogs = lock ? (
    // 잠긴 채 다시 읽지 못했으면(인터넷 끊김 등) 실패가 아니라 잠김 안내를 보인다
    <A1Locked visible={focused && (saver.locked || saver.failed)} text={lock} onClose={saver.close} />
  ) : (
    <SaveFailed visible={focused && saver.failed} busy={saver.saving} onRetry={saver.save} onClose={saver.close} />
  );
  if (changed)
    return (
      <Page title={NEW_PAPER_TITLE} onBack={goBack}>
        <R7nNewDocument
          contract={contract.data}
          list={documents.data}
          history={history.data}
          installments={freshInstallments}
          papers={papers}
          item={item}
          doc={doc}
          failed={(paper.isError || stop === 'gone') && !paper.isFetching && !(stop === 'gone' && documents.isFetching)}
          broken={stop === 'broken'}
          waits={waits}
          download={download}
          saving={saver.saving}
          onPick={(next) => {
            saver.close();
            setPicked(next);
          }}
          onRetry={rereadPaper}
          onView={openPdf}
          onDownload={saver.save}
          firstRecord={record}
        />
        {dialogs}
      </Page>
    );
  return (
    <Page title={PAPER_TITLE} onBack={goBack}>
      <View style={styles.body}>
        <BubbleHeader otter="peek" lead={{ kind: 'note', text: '두 사람이 서명한 차용증이에요' }} title={'서명이 끝난\n차용증이에요'} />
        {waits ? (
          <Text style={[styles.newPaper, keepAll]} {...hangulWord}>
            {NEW_PAPER_WAITS}
          </Text>
        ) : null}
        <PaperCard
          docNo={item.docNo}
          signedAt={item.signedAt}
          live={isLiveContract(contract.data.status)}
          download={download}
          saving={saver.saving}
          onView={openPdf}
          // 잠겨 있어도 새로 읽어 본다. 그사이 송금이 끝났으면 바로 내려받는다
          onDownload={saver.save}
        />
        {doc ? (
          <>
            <Text style={styles.heading} accessibilityRole="header">
              이 차용증의 일정
            </Text>
            <StepCard>
              <Card>
                <SumRow label="빌린 돈" amount={moneyText(doc.terms.amount)} ok okText="이자 없음" />
              </Card>
              <InstallmentList items={scheduleItems(doc.terms)} />
            </StepCard>
          </>
        ) : null}
        <Text style={styles.heading} accessibilityRole="header">
          체결 기록
        </Text>
        {record}
      </View>
      {dialogs}
    </Page>
  );
}
