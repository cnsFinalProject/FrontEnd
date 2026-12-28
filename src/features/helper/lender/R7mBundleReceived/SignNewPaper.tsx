// 7m s4 새 차용증 서명(12.16 1971:722), 그 아래로 펼치는 s4b 원문 읽기(1971:825), 「인증하고 서명하기」 뒤 s4c. 주인 탁유진(18번)
// 처음 차용증(sign/shared/ReadAndSign, 진성민)과 같은 틀이다. 다른 점: 손서명과 필수 확인이 없고(F297), 원문을 끝까지 내리면 바로 켜진다.
// 앱이 받은 PDF 의 지문이 서버 지문과 같을 때만 원문 종이를 그리고 그 지문에 서명한다. 계약일 줄은 서버 글 그대로다(날짜를 미리 적지 않는다).
// 보는 사이 서버 원문이 바뀌면 끝까지 읽음을 비우고 처음부터 다시 읽게 한다. 모바일 웹은 F4c 처럼 서명할 수 없다(인증 앱을 다녀오면 화면이 새로 열린다).
// 뒤로: s4c → s4b(원문 자리로), s4b → s4(원문을 접고 맨 위로), s4 → 들어온 곳.

import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, useWindowDimensions, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';

import { NewPaperSummary, type SummaryText } from '@/features/change/shared/parts/NewPaperSummary';
import { reachedEnd } from '@/features/sign/shared/hooks/signSubmit';
import { PORTONE_READY } from '@/lib/portone';
import { useIdentityReturn } from '@/lib/useIdentityReturn';
import { toast } from '@/ui/toast';

import { useChangePaper } from './hooks/useChangePaper';
import type { useChangeSign } from './hooks/useChangeSign';
import type { ReceivedData } from './hooks/useReceivedData';
import { RECEIVED_STEP, ReceivedPage } from './parts/ReceivedParts';
import { S4Paper } from './S4Paper';
import { S4bRead } from './S4bRead';
import { S4cVerify } from './S4cVerify';

/** 묶음이 아닌 변경(7a s4, 7b s3, 진성민 12.28)이 바꾸는 것: 앱바와 진행바, 원문 위 요약, 원문 서명 줄의 상대 차례 글. 없으면 7m 그대로 */
export type SignLook = {
  page: { title: string; steps: readonly string[]; step: number };
  summary: SummaryText;
  peerWait: string;
};

type Props = { data: ReceivedData; sign: ReturnType<typeof useChangeSign>; onHome: () => void; onBack: () => void; look?: SignLook };

/** 펼친 원문을 화면 위에서 조금 띄워 보인다 */
const SCROLL_GAP = 12;
/** 앱바, 진행바 자리(스크롤이 없을 때 화면 높이에서 뺌) */
const TOP_CHROME = 140;

/** 휴대폰 브라우저에서 포트원 창을 쓰는지(ReadAndSign 과 같은 판단) */
function isMobileWebPortOne(): boolean {
  if (Platform.OS !== 'web' || !PORTONE_READY || typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent ?? '');
}

export function SignNewPaper({ data, sign, onHome, onBack, look }: Props) {
  const { contractId, paperVersion } = data;
  const doc = useChangePaper(contractId, paperVersion);
  const { height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  /** 원문 묶음의 자리와 그 안 종이 끝 표시의 자리. 재기 전에는 null */
  const paperTop = useRef<number | null>(null);
  const markerY = useRef<number | null>(null);
  const lastScroll = useRef<{ offsetY: number; viewportHeight: number } | null>(null);
  /** 끝까지 읽음이 딸린 원문의 지문(확인된 것만) */
  const readHash = useRef<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [readToEnd, setReadToEnd] = useState(false);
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
    if (sign.restarts === 0) return;
    markerY.current = null;
    lastScroll.current = null;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [sign.restarts]);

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

  const scrollToPaper = (animated: boolean) => {
    if (paperTop.current !== null) scrollRef.current?.scrollTo({ y: Math.max(0, paperTop.current - SCROLL_GAP), animated });
  };
  /** 끝까지 읽었는지. 스크롤이 아직 없으면 맨 위에서 화면 높이만큼 보인다고 본다 */
  const judgeEnd = () => {
    if (readToEnd || paperTop.current === null || markerY.current === null) return;
    const scroll = lastScroll.current ?? { offsetY: 0, viewportHeight: Math.max(0, windowHeight - TOP_CHROME) };
    if (reachedEnd(scroll, paperTop.current + markerY.current)) setReadToEnd(true);
  };
  const placePaper = (event: LayoutChangeEvent) => {
    const first = paperTop.current === null;
    paperTop.current = event.nativeEvent.layout.y;
    // 처음 펼쳤거나 s4c 에서 돌아왔을 때 원문 자리로
    if (first) scrollToPaper(true);
    judgeEnd();
  };
  const placeEnd = (event: LayoutChangeEvent) => {
    markerY.current = event.nativeEvent.layout.y;
    judgeEnd();
  };
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement } = event.nativeEvent;
    lastScroll.current = { offsetY: contentOffset.y, viewportHeight: layoutMeasurement.height };
    judgeEnd();
  };

  /** 화면이 통째로 바뀐다. 다음에 원문이 다시 그려지면 그 자리로 옮기게 잰 값을 비운다 */
  const toTop = useCallback(() => {
    paperTop.current = null;
    markerY.current = null;
    lastScroll.current = null;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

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
        <S4cVerify busy={sign.busy} disabled={data.closed || data.sending || data.unread} onVerify={sign.verify} onBack={backToRead} />
      </ReceivedPage>
    );
  return (
    <ReceivedPage {...page} onBack={goBack} scrollRef={scrollRef} onScroll={onScroll}>
      {look ? <NewPaperSummary data={data} {...look.summary} {...summary} /> : <S4Paper data={data} {...summary} />}
      {opened ? (
        <View onLayout={placePaper}>
          <S4bRead
            data={data}
            peerWait={look?.peerWait}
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
