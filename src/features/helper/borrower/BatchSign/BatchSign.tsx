// 묶음 서명: 여러 약속의 일정을 함께 바꾼 빌린 사람이, 상대가 모두 서명한 뒤 새 차용증 여러 장에 이어서 서명한다. 주인 탁유진(27번)
// 장 목록(7m s4 모양) → 원문 1/N … N/N(s4b, 장마다 끝까지) → 본인 확인 한 번(s4c) → 약속마다 하나씩 차례로 저장(API-CTR-22).
// 이 화면만의 피그마 그림은 없다. 7k 메모(1258:43809) 「원문 보고 두 장 서명하기 → 두 장 원문 읽기 → 포트원 인증 한 번 → 두 장 모두 서명」을 7m 의 모양과 규칙으로 만들었다.
// 한 장만 서명되고 끊겨도 남은 장만 이어서 한다. 이미 서명한 장은 다시 보내지 않는다. 묶음이 끝나면 7l, 상대를 기다려야 하면 7k 로 가는 길을 준다.

import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { refreshAfterChange } from '@/api/change';
import { batchSignedToast, readPapersTitle, unsavedLine } from '@/domain/bundleSign';
import { acceptanceOf, isSameAcceptance } from '@/domain/changeSigned';
import { DetailFallback } from '@/features/contract/shared/DetailFallback';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { useIdentityReturn } from '@/lib/useIdentityReturn';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { toast } from '@/ui/toast';

import { usePaperSign, type ReadPaper } from '../../shared/hooks/usePaperSign';
import { PaperVerify } from '../../shared/parts/PaperVerify';
import { BatchList } from './BatchList';
import { BatchSignDialogs, type BatchSignDialog } from './BatchSign.dialogs';
import { BatchRead } from './BatchRead';
import { NO_BATCH, useBatchSignData, type BatchPaper, type BatchSignData } from './hooks/useBatchSignData';
import { BATCH_SIGN_STEP, BATCH_SIGN_TITLE, BatchSignPage } from './parts/BatchSignPage';
import { PaperWatch } from './parts/PaperWatch';

/** 도우미 탭. 묶음이 열려 있으면 7k, 끝났으면 7l 을 그 주소가 스스로 고른다 */
const toHelper = () => router.dismissTo('/(tabs)/helper');

const leaveBack = () => (router.canGoBack() ? router.back() : goHome());

export function BatchSign({ batchId }: { batchId: number | undefined }) {
  if (batchId === undefined) return <DetailFallback title={BATCH_SIGN_TITLE} error={NO_BATCH} retrying={false} onBack={leaveBack} onRetry={() => undefined} />;
  return <Loaded batchId={batchId} />;
}

function Loaded({ batchId }: { batchId: number }) {
  const data = useBatchSignData(batchId);
  if (data.error || !data.loaded)
    return <DetailFallback title={BATCH_SIGN_TITLE} error={data.error} retrying={data.reading} onBack={leaveBack} onRetry={data.reread} />;
  return <Flow data={data} />;
}

/** 약속마다 끝까지 읽은 원문의 지문 */
type Reads = Readonly<Record<number, ReadPaper>>;

function Flow({ data }: { data: BatchSignData }) {
  const { batch, papers, left, stage, closed, watched, sending, unread } = data;
  const count = papers.length;
  const client = useQueryClient();
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const [reads, setReads] = useState<Reads>({});
  /** 읽고 있는 장. null 이면 장 목록 */
  const [readingId, setReadingId] = useState<number | null>(null);
  const [blocked, setBlocked] = useState<{ kind: 'balance' | 'repaying'; contractId: number } | null>(null);

  /** 끝까지 읽은 그 판의 지문. 안 읽었거나, 판이 바뀌었거나, 다시 수락된 새 장이면 undefined */
  const readOf = ({ contractId, version, change }: BatchPaper): ReadPaper | undefined => {
    const read = reads[contractId];
    return read?.version === version && change && isSameAcceptance(read, acceptanceOf(change)) ? read : undefined;
  };
  // 서명한 장의 읽음은 버린다. 그 약속의 수락이 취소돼 새 차용증이 다시 생기면 처음부터 읽는다
  if (!closed && Object.keys(reads).some((id) => !left.some((one) => one.contractId === Number(id)))) {
    setReads(Object.fromEntries(Object.entries(reads).filter(([id]) => left.some((one) => one.contractId === Number(id)))));
  }

  const sign = usePaperSign({
    contractId: (left[0] ?? papers[0])?.contractId ?? 0,
    needed: left,
    active: stage === 'sign',
    closed,
    unread,
    sending,
    fresh: data.fresh,
    reread: data.rereadBatch,
    // 마지막 장까지 저장됨. 새 일정으로 바뀌었는지 묶음을 바로 읽는다
    onSaved: () => void data.rereadBatch(),
    // 남은 장이 읽은 장과 달라짐: 아직 안 읽은 첫 장을 연다
    onUnread: () => setReadingId((left.find((one) => !readOf(one)) ?? left[0])?.contractId ?? null),
    onBlocked: (kind, contractId) => setBlocked({ kind, contractId }),
  });

  // 읽기부터 다시: 지문이 바뀐 장부터 끝까지 읽음을 비운다. 서버가 물리친 것이면 보내던(남은 것 가운데 첫) 장이다
  const [restarts, setRestarts] = useState(sign.restarts);
  /** 지문이 바뀐 장. 읽기부터 다시 할 때 그 장부터 */
  const [fromId, setFromId] = useState<number | null>(null);
  if (restarts !== sign.restarts) {
    setRestarts(sign.restarts);
    const from = Math.max(0, left.findIndex((one) => one.contractId === fromId));
    const keep = left.slice(0, from).map((one) => one.contractId);
    setReads((now) => Object.fromEntries(Object.entries(now).filter(([id]) => keep.includes(Number(id)))));
    setReadingId(left[from]?.contractId ?? null);
    setFromId(null);
  }
  // 서명할 수 없게 되면(상대가 수락을 취소함, 모두 서명함) 장 목록으로
  const at = left.findIndex((one) => one.contractId === readingId);
  if (readingId !== null && !closed && (stage !== 'sign' || at < 0)) setReadingId(null);

  useIdentityReturn(() => {
    toast('휴대폰 웹에서는 서명할 수 없어요', { sub: '앱에서 다시 해 주세요' });
  });

  const home = useCallback(() => go(goHome), [go]);
  const helper = useCallback(() => go(toHelper), [go]);

  /** 보는 동안 남은 돈이 바뀌어 끝났으면 까닭(7k a4)을 먼저 말하고, 확인을 누르면 7l 로 */
  const balance = blocked?.kind === 'balance' || (stage === 'ended' && watched && batch?.endReason === 'SCHEDULE_CHANGED');
  const over = stage === 'applied' || (stage === 'ended' && !balance);
  const sentAway = useRef(false);
  useEffect(() => {
    if (!focused || sending || !over || sentAway.current) return;
    sentAway.current = true;
    // 회차, 홈, 캘린더, 문서 목록도 지금 값으로
    for (const { contractId } of papers) refreshAfterChange(client, contractId);
    if (stage !== 'applied') return helper();
    const { message, sub } = batchSignedToast(count);
    toast(message, { sub });
    home();
  }, [client, count, focused, helper, home, over, papers, sending, stage]);

  const verifying = sign.step === 'verify';
  const back = () => {
    if (verifying) return sign.backToRead();
    if (at > 0) return setReadingId(left[at - 1].contractId);
    if (readingId !== null) return setReadingId(null);
    if (router.canGoBack()) return go(() => router.back());
    helper();
  };
  // 뒤로 듣는 곳(BatchSignPage)이 그릴 때마다 다시 듣지 않게 한 함수로 넘긴다
  const latestBack = useRef(back);
  useEffect(() => {
    latestBack.current = back;
  });
  const goBack = useCallback(() => latestBack.current(), []);

  const locked = closed || sending || unread || sign.busy;
  const reading = at >= 0 ? left[at] : undefined;
  /** 읽었거나 읽고 있던 원문의 지문이 바뀜 */
  const onChanged = (contractId: number, announce = true) => {
    if (closed) return;
    setFromId(contractId);
    sign.originalChanged(announce);
  };

  const dialog: BatchSignDialog | null = unread ? 'unread' : balance ? 'balance' : stage !== 'sign' ? null : blocked ? 'repaying' : sign.dialog;
  const call = papers.find((one) => one.contractId === blocked?.contractId)?.call ?? null;

  return (
    <>
      {left.map((one) => {
        const read = readOf(one);
        return read ? <PaperWatch key={`${read.contractId}-${read.docHash}`} {...read} onChanged={onChanged} /> : null;
      })}
      {verifying ? (
        <BatchSignPage key="verify" step={BATCH_SIGN_STEP.verify} onBack={goBack}>
          <PaperVerify title={readPapersTitle(left.length)} busy={sign.busy} disabled={closed || sending || unread} onVerify={sign.verify} onBack={sign.backToRead} />
        </BatchSignPage>
      ) : reading ? (
        <BatchRead
          key={`${reading.contractId}-${restarts}`}
          paper={reading}
          index={at}
          total={left.length}
          read={readOf(reading) !== undefined}
          rejectedHash={sign.rejectedHash}
          locked={locked}
          papersReading={data.papersReading}
          onRereadPapers={data.rereadPapers}
          onRead={(paper) => setReads((now) => ({ ...now, [paper.contractId]: paper }))}
          onChanged={onChanged}
          onNext={() => {
            const following = left[at + 1] ?? left.find((one) => !readOf(one));
            if (following) return setReadingId(following.contractId);
            sign.toVerify(left.flatMap((one) => readOf(one) ?? []));
          }}
          onBack={goBack}
        />
      ) : (
        <BatchList data={data} disabled={locked} onRead={() => setReadingId(left[0]?.contractId ?? null)} onLater={home} onProgress={helper} onBack={goBack} />
      )}
      <BatchSignDialogs
        dialog={dialog}
        call={call}
        count={count}
        signDueAt={batch?.signDueAt}
        unsaved={unsavedLine(count, left.length)}
        signing={sign.busy || sending}
        reading={data.reading}
        acts={{
          reread: data.reread,
          home,
          closeSign: sign.closeDialog,
          retrySign: sign.retry,
          closeBlocked: () => setBlocked(null),
          ended: () => {
            setBlocked(null);
            helper();
          },
        }}
      />
    </>
  );
}
