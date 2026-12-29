// 7m s4 새 차용증 서명(12.16 1971:722), 그 아래로 펼치는 s4b 원문 읽기(1971:825), 「인증하고 서명하기」 뒤 s4c. 주인 탁유진(18번)
// 처음 차용증(sign/shared/ReadAndSign, 진성민)과 같은 틀이다. 다른 점: 손서명과 필수 확인이 없고(F297), 원문을 끝까지 내리면 바로 켜진다.
// 앱이 받은 PDF 의 지문이 서버 지문과 같을 때만 원문 종이를 그리고 그 지문에 서명한다. 계약일 줄은 서버 글 그대로다(날짜를 미리 적지 않는다).
// 보는 사이 서버 원문이 바뀌면 끝까지 읽음을 비우고 처음부터 다시 읽게 한다. 모바일 웹은 F4c 처럼 서명할 수 없다(인증 앱을 다녀오면 화면이 새로 열린다).
// 뒤로: s4c → s4b(원문 자리로), s4b → s4(원문을 접고 맨 위로), s4 → 들어온 곳.

import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { NewPaperSummary, type SummaryText } from '@/features/change/shared/parts/NewPaperSummary';
import { useIdentityReturn } from '@/lib/useIdentityReturn';
import { toast } from '@/ui/toast';

import { useChangePaper } from '../../shared/hooks/useChangePaper';
import { usePaperScroll } from '../../shared/hooks/usePaperScroll';
import { isMobileWebPortOne } from '../../shared/mobileWebPortOne';
import { PaperRead } from '../../shared/parts/PaperRead';
import { PaperVerify } from '../../shared/parts/PaperVerify';
import type { useChangeSign } from './hooks/useChangeSign';
import type { ReceivedData } from './hooks/useReceivedData';
import { RECEIVED_STEP, ReceivedPage } from './parts/ReceivedParts';
import { S4Paper } from './S4Paper';

/** 묶음이 아닌 변경(7a s4, 7b s3, 진성민 12.28)이 바꾸는 것: 앱바와 진행바, 원문 위 요약, 원문 서명 줄의 상대 차례 글. 없으면 7m 그대로 */
export type SignLook = {
  page: { title: string; steps: readonly string[]; step: number };
  summary: SummaryText;
  peerWait: string;
};

type Props = { data: ReceivedData; sign: ReturnType<typeof useChangeSign>; onHome: () => void; onBack: () => void } & (
  | { look: SignLook; onUndo?: undefined }
  /** 7m: 「수락 취소하기」가 있다(API-CTR-36 은 묶음 요청용이라 7a, 7b 에는 없음) */
  | { look?: undefined; onUndo: () => void }
);

export function SignNewPaper({ data, sign, onHome, onBack, look, onUndo }: Props) {
  const { contractId, paperVersion } = data;
  const doc = useChangePaper(contractId, paperVersion);
  /** 끝까지 읽음이 딸린 원문의 지문(확인된 것만) */
  const readHash = useRef<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [readToEnd, setReadToEnd] = useState(false);
  const { scrollRef, scrollToPaper, placePaper, placeEnd, onScroll, reread, toTop } = usePaperScroll({ done: readToEnd, onEnd: () => setReadToEnd(true), jump: true });
  const verifiedHash = doc.state.kind === 'verified' && doc.original?.content ? doc.state.docHash : null;

  useIdentityReturn(() => {
    toast('휴대폰 웹에서는 서명할 수 없어요', { sub: '앱에서 다시 해 주세요' });
  });

  // 읽기부터 다시(원문이 바뀜): 끝까지 읽음을 비우고 맨 위로
  const [restarts, setRestarts] = useState(sign.restarts);
  if (restarts !== sign.restarts) {
    setRestarts(sign.restarts);
    setReadToEnd(false);
  }
  useEffect(() => {
    if (sign.restarts > 0) reread();
  }, [reread, sign.restarts]);

  // 서버가 물리친 지문이면 원문을 다시 받는다
  const reload = useRef(doc.reload);
  useEffect(() => {
    reload.current = doc.reload;
  });
  useEffect(() => {
    if (sign.rejectedHash !== null) void reload.current();
  }, [sign.rejectedHash]);

  // 그릴 때마다 돌지만 지문이 바뀐 때 한 번만 일한다. 새 지문을 앱이 계산하기 전에 서버 지문만 보고 바로 비운다
  useEffect(() => {
    const before = readHash.current;
    if (!data.closed && before && doc.serverHash && doc.serverHash !== before) {
      readHash.current = null;
      sign.originalChanged(readToEnd || (opened && before !== sign.rejectedHash));
    }
    if (verifiedHash) readHash.current = verifiedHash;
  });

  const verifying = sign.step === 'verify';
  const { backToRead } = sign;
  const back = () => {
    if (verifying) return backToRead();
    if (!opened) return onBack();
    setOpened(false);
    toTop();
  };
  // 뒤로 듣는 곳(ReceivedPage)이 그릴 때마다 다시 듣지 않게 한 함수로 넘긴다
  const latestBack = useRef(back);
  useEffect(() => {
    latestBack.current = back;
  });
  const goBack = useCallback(() => latestBack.current(), []);

  const locked = data.closed || data.sending || data.unread || sign.busy;
  const noVersion = paperVersion === null;
  const state = noVersion ? { kind: data.papersFailed ? ('failed' as const) : ('loading' as const) } : doc.state;

  const page = look?.page ?? { step: RECEIVED_STEP.paper };
  const summary = {
    disabled: data.closed || data.unread,
    onRead: () => {
      setOpened(true);
      scrollToPaper(true);
    },
    onLater: onHome,
  };

  if (verifying)
    return (
      <ReceivedPage {...page} onBack={goBack} scrollRef={scrollRef}>
        <PaperVerify busy={sign.busy} disabled={data.closed || data.sending || data.unread} onVerify={sign.verify} onBack={backToRead} />
      </ReceivedPage>
    );
  return (
    <ReceivedPage {...page} onBack={goBack} scrollRef={scrollRef} onScroll={onScroll}>
      {look ? <NewPaperSummary data={data} {...look.summary} {...summary} /> : <S4Paper data={data} {...summary} onUndo={onUndo} undoLocked={locked || sign.dialog === 'retry'} />}
      {opened ? (
        <View onLayout={placePaper}>
          <PaperRead
            myRole={data.detail.myRole}
            signatures={data.detail.document?.version === paperVersion ? data.detail.document.signatures : []}
            waitingText={look?.peerWait ?? '모두 수락한 뒤'}
            original={doc.original}
            state={state}
            busy={noVersion ? data.papersReading : doc.busy}
            onReload={noVersion ? data.rereadPapers : () => void doc.reload()}
            onPaperEnd={placeEnd}
            mobileWeb={isMobileWebPortOne()}
            ready={verifiedHash !== null && readToEnd}
            disabled={locked}
            onSign={() => {
              if (verifiedHash === null || paperVersion === null) return;
              sign.toVerify({ version: paperVersion, docHash: verifiedHash });
              toTop();
            }}
          />
        </View>
      ) : null}
    </ReceivedPage>
  );
}
