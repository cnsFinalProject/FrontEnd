// 묶음 서명의 원문 한 장(7m s4b 모양, 한 장이 한 화면): 끝까지 내려야 버튼이 켜진다. 마지막 장이 아니면 「다음 원문 보기」, 마지막이면 「인증하고 서명하기」. 주인 탁유진(27번)
// 앱이 받은 PDF 의 지문이 서버 지문과 같을 때만 원문을 그린다. 읽은 지문은 BatchSign 이 메모리에만 둔다.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { readingLabel } from '@/domain/bundleSign';
import { acceptanceOf, isSameAcceptance, type Acceptance } from '@/domain/changeSigned';

import { renewChangePaper, useChangePaper } from '../../shared/hooks/useChangePaper';
import { usePaperScroll } from '../../shared/hooks/usePaperScroll';
import type { ReadPaper } from '../../shared/hooks/usePaperSign';
import { isMobileWebPortOne } from '../../shared/mobileWebPortOne';
import { PaperRead } from '../../shared/parts/PaperRead';
import type { BatchPaper } from './hooks/useBatchSignData';
import { BATCH_SIGN_STEP, BatchSignPage } from './parts/BatchSignPage';

type Props = {
  paper: BatchPaper;
  /** 남은 장 가운데 몇 번째(0부터)와 모두 몇 장 */
  index: number;
  total: number;
  /** 이미 끝까지 읽음 */
  read: boolean;
  /** 서버가 물리친 지문. 있으면 원문을 다시 받는다 */
  rejectedHash: string | null;
  locked: boolean;
  papersReading: boolean;
  onRereadPapers: () => void;
  onRead: (paper: ReadPaper) => void;
  /** 읽는 도중 서버 원문이 바뀜. announce 가 거짓이면 이미 알린 것 */
  onChanged: (contractId: number, announce: boolean) => void;
  onNext: () => void;
  onBack: () => void;
};

export function BatchRead({ paper, index, total, read, rejectedHash, locked, papersReading, onRereadPapers, onRead, onChanged, onNext, onBack }: Props) {
  const { contractId, version, detail, change } = paper;
  const client = useQueryClient();
  const doc = useChangePaper(contractId, version);
  const verifiedHash = doc.state.kind === 'verified' && doc.original?.content ? doc.state.docHash : null;
  const { scrollRef, placePaper, placeEnd, onScroll } = usePaperScroll({
    done: read,
    onEnd: () => {
      if (verifiedHash !== null && version !== null && change) onRead({ contractId, version, docHash: verifiedHash, ...acceptanceOf(change) });
    },
  });

  const reload = useRef(doc.reload);
  useEffect(() => {
    reload.current = doc.reload;
  });
  useEffect(() => {
    if (rejectedHash !== null) void reload.current();
  }, [rejectedHash]);

  // 끝까지 읽기 전에 서버 원문이 바뀜: 읽던 자리를 버리고 처음부터(7m SignNewPaper 와 같음). 다 읽은 장은 PaperWatch 가 본다.
  // 그릴 때마다 돌지만 지문이 바뀐 때 한 번만 일한다
  const seenHash = useRef<string | null>(null);
  const { serverHash } = doc;
  useEffect(() => {
    const before = seenHash.current;
    if (!read && before && serverHash && serverHash !== before) {
      seenHash.current = null;
      onChanged(contractId, before !== rejectedHash);
      return;
    }
    if (verifiedHash) seenHash.current = verifiedHash;
  });

  // 이 장을 펴 둔 사이 수락이 취소됐다가 다시 수락됨: 판 번호와 지문이 같아도 새 장이라 원문을 다시 받아 처음부터
  const seenAccept = useRef<Acceptance | null>(null);
  useEffect(() => {
    if (version === null || !change) return;
    const before = seenAccept.current;
    seenAccept.current = acceptanceOf(change);
    if (!before || isSameAcceptance(before, seenAccept.current)) return;
    renewChangePaper(client, contractId, version);
    onChanged(contractId, true);
  });

  const noVersion = version === null;
  return (
    <BatchSignPage step={BATCH_SIGN_STEP.read} onBack={onBack} scrollRef={scrollRef} onScroll={onScroll}>
      <View onLayout={placePaper}>
        <PaperRead
          label={readingLabel(index, total, paper.call)}
          myRole="BORROWER"
          signatures={detail?.document && detail.document.version === version ? detail.document.signatures : []}
          waitingText="서명했어요"
          original={doc.original}
          state={noVersion ? { kind: papersReading ? 'loading' : 'failed' } : doc.state}
          busy={noVersion ? papersReading : doc.busy}
          onReload={noVersion ? onRereadPapers : () => void doc.reload()}
          onPaperEnd={placeEnd}
          mobileWeb={isMobileWebPortOne()}
          ready={verifiedHash !== null && read}
          disabled={locked}
          signLabel={index + 1 < total ? '다음 원문 보기' : undefined}
          onSign={onNext}
        />
      </View>
    </BatchSignPage>
  );
}
