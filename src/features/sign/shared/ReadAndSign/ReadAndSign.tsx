// 원문 읽고 서명 화면. 빌려주는 사람 F4c(lender/F4cReadAndSign)와 빌리는 사람 F4h s2~s4(borrower/F4hSafetyToSign)가 약속 취소 글을 넘겨 쓴다, 주인 진성민
// 피그마 「1208 프론트」 F4c 1258:4226(앞쪽 1860:2122 A3, 뒤쪽 A2), F4h 1258:32736(같은 판). 아래 s, a 번호는 F4c 기준
// 4.4.3(1/2, PR #75): s1 차용증 요약 → 「원문 보고 서명하기」로 s2 원문을 펼침, 「고칠 곳이 있어요, 다시 협상」 → a3 → API-CTR-21 → 협상 화면.
// 4.4.3(2/2): s2 아래 손서명칸과 필수 확인 2개(shared/parts/SignPlate.tsx), 원문을 끝까지 내리고 서명하고 두 곳을 체크하면 「인증하고 서명하기」가 켜짐
// → s5 「서명 저장 전에 본인 확인해요」(같은 화면에서 바꿔 그림) → 「본인 확인하기」 = 포트원 인증 → 서명 저장(API-CTR-22) → 다시 읽은 상세로
// SignRoute 가 s3(상대 서명 기다림, F4cSigned.tsx)이나 s4(체결)를 그린다. 인증이 안 되면 a1, 서버가 저장하지 못하면 「지금 서명을 마치지 못했어요」.
// 원문(API-DOC-01)은 앱이 받은 PDF 로 SHA-256 을 계산해 서버 지문과 같을 때만 종이를 보이고, 그 지문을 서명에 싣는다(shared/hooks/useOriginalDocument.ts).
// 「약속 취소」(a2, API-CTR-19 QUIT)는 서명 전에도 둔다. 피그마는 내 서명 뒤(s3)에만 있지만, 다른 기기에서 안전 확인을 마친 사람에게
// 「멈추려면 약속을 취소해 주세요」라고 안내하므로 이 화면에도 있어야 한다(#67 ce32911 에서 자리 표시에 둔 것을 옮김).
// 역제안을 5번 다 쓴 합의(상세 counterRemaining 0)는 「다시 협상」을 막고 이유를 보인다. 풀면 협상 화면에서 고친 조건을 보낼 수 없어
// (F3 쓰기 구역이 막음) 합의로 돌아갈 길도 없이 멈추기 때문이다. 풀 때 남은 수를 어떻게 할지는 명세에 없다(src/api/MISSING.md 「다시 협상 요청과 결과」).
// 모바일 웹(포트원 키가 있을 때)은 인증 앱으로 떠났다가 이 주소로 돌아오므로 화면이 새로 열려 손서명이 사라진다. 그래서 모바일 웹 서명은 지원하지 않고
// 「휴대폰 웹에서는 서명할 수 없어요. 앱에서 해 주세요」를 보이고 버튼을 끈다(앱은 웹뷰 창이라 해당 없음, 목업 테스트 창은 화면 안이라 됨. MISSING.md).
// 보는 사이 서버 원문의 지문이 바뀌면(앱을 나갔다 돌아와 다시 읽음 등) 끝까지 읽음, 손서명, 체크를 비우고 맨 위부터 다시 읽게 한다.
// 새 지문을 앱이 계산하기 전에 서버 지문만 보고 바로 비운다. s5, 인증 창, 저장 요청 중일 때는 useSignSubmit 의 originalChanged 가 정한다.
// 안드로이드 뒤로 버튼은 s5 에서 s2 로 돌아간다(서명과 체크는 그대로).
// 「끝까지 읽음」은 원문 묶음의 자리(originalTop)와 그 안 종이 끝 표시의 자리(markerY)를 따로 재어 판단할 때 더한다(레이아웃 순서와 상관없게).
// 원문이 화면보다 짧아 스크롤이 없으면(태블릿, PC 웹) 자리를 잰 때 화면 높이로 판단한다.

import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { BackHandler, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, Platform, type ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { useMyName } from '@/api/sign';
import { ROLE_TITLE, signerLines } from '@/domain/originalPaper';
import { callName } from '@/domain/people';
import { PORTONE_READY } from '@/lib/portone';
import { useIdentityReturn } from '@/lib/useIdentityReturn';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import type { SignaturePadHandle } from '@/ui/sign/SignaturePad';
import { isSigned, type SignStroke } from '@/ui/sign/signatureStrokes';
import { SignDocument } from '@/ui/sign/SignDocument';
import { StepProgress } from '@/ui/StepProgress';
import { keepAll } from '@/ui/textWrap';
import { toast } from '@/ui/toast';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { counterUsedUp } from '../../../negotiate/shared/hooks/negotiateStage';
import { UnreadNotice } from '../../../negotiate/shared/parts/UnreadNotice';
import type { OriginalState } from '../hooks/originalState';
import { canSign, reachedEnd, signGateHint } from '../hooks/signSubmit';
import { useOriginalDocument } from '../hooks/useOriginalDocument';
import { useSafetyFlow } from '../hooks/useSafetyFlow';
import { useSignSubmit } from '../hooks/useSignSubmit';
import { CancelContract, type CancelCopy, IdentityFailed, Renegotiate, REOPEN_BLOCKED } from '../parts/SignDialogs';
import { SignPlate } from '../parts/SignPlate';
import { SignSaveFailed } from '../parts/SignSaveFailed';
import { VerifyPlate } from '../parts/SignSteps';
import { SummaryCard } from '../parts/SummaryCard';
import type { SignScreenProps } from '../signScreen';
import { styles } from './ReadAndSign.styles';

type Props = SignScreenProps & {
  /** 서명 전 「약속 취소」 알림창 글. 이름은 원문에서 읽은 상대 이름 */
  cancelCopy: (peerCall: string) => CancelCopy;
};

/** 펼친 원문을 화면 위에서 조금 띄워 보인다 */
const SCROLL_GAP = 12;

const noNext = () => undefined;

/** 꺼진 「인증하고 서명하기」 아래 글(피그마 1860:2236) */
const SIGN_OFF_CAPTION = '끝까지 읽고 서명한 뒤 두 곳을 체크하면 켜져요';

const MOBILE_WEB_CAPTION = '휴대폰 웹에서는 서명할 수 없어요. 앱에서 해 주세요';

/** 앱바, 진행바 자리(스크롤이 없을 때 화면 높이에서 뺌) */
const TOP_CHROME = 140;

/** 휴대폰 브라우저에서 포트원 창을 쓰는지. 인증 앱으로 떠났다 돌아오면 화면이 새로 열려 손서명이 사라진다 */
function isMobileWebPortOne(): boolean {
  if (Platform.OS !== 'web' || !PORTONE_READY || typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent ?? '');
}

export function ReadAndSign({ contractId, detail, sending, unread, ended, reloading, onReload, onHome, cancelCopy }: Props) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const padRef = useRef<SignaturePadHandle>(null);
  const originalTop = useRef<number | null>(null);
  /** 원문 묶음 안 종이 끝 표시의 y. 종이가 그려진 뒤에만 */
  const markerY = useRef<number | null>(null);
  /** 마지막 스크롤 위치. 스크롤이 한 번도 없으면 null */
  const lastScroll = useRef<{ offsetY: number; viewportHeight: number } | null>(null);
  /** 끝까지 읽음, 손서명, 체크가 딸린 원문의 지문(확인된 것만) */
  const paperHash = useRef<string | null>(null);
  /** 서버가 HASH_MISMATCH 로 물리친 원문의 지문. 이미 알렸으므로 새 원문이 와도 또 알리지 않는다 */
  const rejectedHash = useRef<string | null>(null);
  const { height: windowHeight } = useWindowDimensions();
  const [padKey, setPadKey] = useState(0);
  const [opened, setOpened] = useState(false);
  const [readToEnd, setReadToEnd] = useState(false);
  const [strokes, setStrokes] = useState<SignStroke[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [readAll, setReadAll] = useState(false);
  const [eSignAgree, setESignAgree] = useState(false);
  const [making, setMaking] = useState(false);
  const fallbackName = useMyName(detail.myRole);
  const doc = useOriginalDocument(contractId, detail.latestOffer?.offerId ?? 0);
  const outside = sending || unread || ended;
  const flow = useSafetyFlow({ contractId, offerId: detail.latestOffer?.offerId, questions: [], locked: outside, onNext: noNext });

  const resetSigning = () => {
    setReadToEnd(false);
    markerY.current = null;
    // s5 로 갈 때 맨 위로 옮겼고 s5 에서는 스크롤을 재지 않으므로, 그 전 자리로 새 원문의 끝까지 읽음을 판단하지 않게(PR #79 코드래빗)
    lastScroll.current = null;
    setStrokes([]);
    // 긋던 중 서명칸이 사라지면 손을 뗀 알림이 오지 않아 본문이 잠긴 채 남는다
    setDrawing(false);
    setPadKey((key) => key + 1);
    setReadAll(false);
    setESignAgree(false);
  };
  const submit = useSignSubmit({
    contractId,
    locked: unread || ended,
    onRestart: () => {
      resetSigning();
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    },
    onHashRejected: (sentHash) => {
      rejectedHash.current = sentHash;
      void doc.reload();
    },
    onConsentsLost: () => {
      setReadAll(false);
      setESignAgree(false);
    },
  });
  const locked = outside || submit.busy || making;
  const noticeOpen = unread || ended;
  // 역제안을 다 써서 풀면 고친 조건을 보낼 수 없다(null 은 모름이라 막지 않음, 협상 화면과 같은 기준)
  const reopenBlocked = counterUsedUp(detail.counterRemaining);

  // 모바일 웹: 인증 앱을 다녀와 이 화면이 새로 열림(위 안내가 있어도 주소로 들어온 경우). 손서명이 메모리에만 있어 사라졌다
  useIdentityReturn(() => {
    toast('휴대폰 웹에서는 서명할 수 없어요', { sub: '앱에서 다시 해 주세요' });
  });

  // 요약의 이름도 원문(당사자 칸)에서 먼저 읽는다(F-CTR-16). 원문 글이 없을 때만 상세와 내 정보
  const parties = doc.original?.content?.parties ?? [];
  const peerName = parties.find((party) => party.role !== detail.myRole)?.name ?? detail.peer?.name ?? '상대';
  const peerCall = callName(peerName);
  const myName = parties.find((party) => party.role === detail.myRole)?.name ?? fallbackName;
  // 받은 PDF 가 서버 원문과 다르면 위 요약도 믿을 수 없어 흐리게 둔다
  const doubtful = doc.state.kind === 'mismatch';
  const verifiedHash = doc.state.kind === 'verified' ? doc.state.docHash : null;
  // 그릴 때마다 돌지만 지문이 바뀐 때 한 번만 일한다
  useEffect(() => {
    const before = paperHash.current;
    if (before && doc.serverHash && doc.serverHash !== before) {
      paperHash.current = null;
      const worked = readToEnd || strokes.length > 0 || readAll || eSignAgree;
      submit.originalChanged(worked || (opened && before !== rejectedHash.current));
    }
    if (verifiedHash) paperHash.current = verifiedHash;
  });
  const mobileWeb = isMobileWebPortOne();
  const gate = { verified: verifiedHash !== null && Boolean(doc.original?.content), readToEnd, drawn: isSigned(strokes), readAll, eSignAgree };
  const signReady = canSign(gate) && !mobileWeb;

  // 안드로이드 뒤로: s5 에서는 s2 로(주소를 닫으면 서명과 체크가 사라짐)
  const verifying = submit.step === 'verify';
  const backToRead = submit.backToRead;
  useEffect(() => {
    if (!verifying) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      backToRead();
      return true;
    });
    return () => subscription.remove();
  }, [verifying, backToRead]);

  const openOriginal = () => {
    setOpened(true);
    // 이미 펼쳐져 있으면 그 자리로 옮긴다. 처음 펼치면 자리를 잰 뒤(onLayout) 옮긴다
    if (originalTop.current !== null) scrollRef.current?.scrollTo({ y: Math.max(0, originalTop.current - SCROLL_GAP), animated: true });
  };
  const placeOriginal = (event: LayoutChangeEvent) => {
    const first = originalTop.current === null;
    originalTop.current = event.nativeEvent.layout.y;
    if (first) scrollRef.current?.scrollTo({ y: Math.max(0, originalTop.current - SCROLL_GAP), animated: true });
    judgeEnd();
  };
  /** 원문 종이 끝(스크롤 내용 기준 y). 두 자리를 다 잰 뒤에만 */
  const paperEnd = () => (originalTop.current === null || markerY.current === null ? null : originalTop.current + markerY.current);
  /** 끝까지 읽었는지 판단. 스크롤이 아직 없으면 맨 위에서 화면 높이만큼 보인다고 본다 */
  const judgeEnd = () => {
    if (readToEnd || submit.step !== 'read') return;
    const scroll = lastScroll.current ?? { offsetY: 0, viewportHeight: Math.max(0, windowHeight - TOP_CHROME) };
    if (reachedEnd(scroll, paperEnd())) setReadToEnd(true);
  };
  /** 종이 바로 아래 표시의 자리(원문 묶음 안 y) */
  const placePaperEnd = (event: LayoutChangeEvent) => {
    markerY.current = event.nativeEvent.layout.y;
    judgeEnd();
  };
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement } = event.nativeEvent;
    lastScroll.current = { offsetY: contentOffset.y, viewportHeight: layoutMeasurement.height };
    judgeEnd();
  };

  /** 「인증하고 서명하기」: 서명 그림을 PNG 로 만들어 s5 로 */
  const toVerify = () => {
    if (!signReady || locked || !verifiedHash) return;
    setMaking(true);
    void (padRef.current?.toPngBase64() ?? Promise.resolve(null)).then((pngBase64) => {
      setMaking(false);
      // 그림을 만드는 사이 원문이 바뀌었으면(위에서 이미 비우고 알림) 옛 원문의 서명으로 넘어가지 않는다
      if (paperHash.current !== verifiedHash) return;
      if (pngBase64 === null) {
        toast('서명 그림을 만들지 못했어요', { sub: '다시 쓰기를 누르고 한 번 더 써 주세요' });
        return;
      }
      submit.toVerify({ pngBase64, docHash: verifiedHash, version: detail.document?.version ?? 1, consents: { readAll, eSignAgree } });
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      // 맨 위로 옮긴 스크롤 알림은 s5(onScroll 없음)에서 와 버려질 수 있어 직접 맨 위로 적는다
      lastScroll.current = null;
    });
  };

  const original = doc.original;
  const dialogs = (
    <>
      <Renegotiate
        visible={flow.dialog === 'reopen' && !noticeOpen && !reopenBlocked}
        busy={flow.reopening}
        round={detail.latestOffer?.round}
        peerCall={peerCall}
        onReopen={flow.reopen}
        onClose={flow.closeDialog}
      />
      <CancelContract visible={flow.dialog === 'cancel' && !noticeOpen} busy={flow.quitting} copy={cancelCopy(peerCall)} onCancel={flow.quit} onClose={flow.closeDialog} />
      <IdentityFailed visible={submit.dialog === 'identity' && !noticeOpen} onRetry={submit.closeDialog} onClose={submit.closeDialog} />
      <SignSaveFailed visible={submit.dialog === 'retry' && !noticeOpen} busy={submit.busy} onRetry={submit.retry} onClose={submit.closeDialog} />
      <UnreadNotice visible={unread && !ended} busy={reloading} onReload={onReload} onHome={onHome} />
    </>
  );
  const progress = <StepProgress steps={CONNECT_STEPS} current={2} />;

  if (submit.step === 'verify')
    return (
      <Page title="원문 읽고 서명" progress={progress} scrollRef={scrollRef} onBack={submit.backToRead}>
        <VerifyPlate />
        <View style={[styles.actions, styles.last]}>
          <Button label="본인 확인하기" onPress={submit.verify} disabled={outside} busy={submit.busy} />
          <Button label="원문으로 돌아가기" kind="text" onPress={submit.backToRead} disabled={submit.busy} />
        </View>
        {dialogs}
      </Page>
    );

  return (
    <Page title="원문 읽고 서명" progress={progress} scrollRef={scrollRef} onScroll={onScroll} scrollEnabled={!drawing}>
      <View style={[styles.summary, doubtful && styles.doubtful]} accessibilityHint={doubtful ? '받은 원문이 서버 원문과 달라 확인되지 않은 요약이에요' : undefined}>
        {original ? (
          <SummaryCard terms={original.terms} myRole={detail.myRole} myName={myName} peerName={peerName} />
        ) : (
          <OriginalMessage state={doc.state} reopenBlocked={reopenBlocked} busy={doc.busy} onReload={() => void doc.reload()} />
        )}
      </View>
      <View style={styles.actions}>
        <Button label="원문 보고 서명하기" onPress={openOriginal} disabled={!original || noticeOpen} />
        <Button
          label="고칠 곳이 있어요, 다시 협상"
          kind="text"
          onPress={flow.askReopen}
          disabled={locked || reopenBlocked}
          accessibilityHint={reopenBlocked ? REOPEN_BLOCKED : undefined}
        />
        {reopenBlocked ? <Text style={[styles.caption, keepAll]}>{REOPEN_BLOCKED}</Text> : null}
      </View>

      {opened && original ? (
        <View onLayout={placeOriginal}>
          <View style={styles.band} />
          <Text style={[styles.heading, keepAll]} accessibilityRole="header">
            원문을 끝까지 읽고 서명해요
          </Text>
          {doc.state.kind === 'verified' && original.content ? (
            <>
              <View style={styles.paper}>
                <SignDocument
                  contractNo={original.contractNo}
                  terms={original.terms}
                  content={original.content}
                  signers={signerLines(original.content.parties, detail.myRole, detail.document?.signatures ?? [])}
                />
              </View>
              {/* 종이 끝 표시. 이 자리가 화면 안에 들어오면 끝까지 읽은 것으로 본다(F-CTR-18) */}
              <View onLayout={placePaperEnd} />
              <View style={styles.signPlate}>
                <SignPlate
                  ref={padRef}
                  signerLabel={`${ROLE_TITLE[detail.myRole]} ${myName}`}
                  strokes={strokes}
                  onStrokes={setStrokes}
                  padKey={padKey}
                  onDrawingChange={setDrawing}
                  readAll={readAll}
                  eSignAgree={eSignAgree}
                  onReadAll={setReadAll}
                  onESignAgree={setESignAgree}
                  disabled={locked}
                />
              </View>
            </>
          ) : (
            <OriginalMessage state={doc.state} reopenBlocked={reopenBlocked} noContent={doc.state.kind === 'verified'} busy={doc.busy} onReload={() => void doc.reload()} />
          )}
          <View style={styles.actions}>
            <Button
              label="인증하고 서명하기"
              onPress={toVerify}
              disabled={!signReady || locked}
              busy={making}
              accessibilityHint={signReady ? undefined : mobileWeb ? MOBILE_WEB_CAPTION : signGateHint(gate)}
            />
            {signReady ? null : <Text style={[styles.caption, keepAll]}>{mobileWeb ? MOBILE_WEB_CAPTION : SIGN_OFF_CAPTION}</Text>}
          </View>
        </View>
      ) : null}

      <View style={[styles.actions, styles.last]}>
        <Button label="약속 취소" kind="text" danger onPress={flow.askCancel} disabled={locked} />
      </View>
      {dialogs}
    </Page>
  );
}

const MESSAGES: Record<Exclude<OriginalState['kind'], 'verified'>, { title: string; sub?: string; reload: boolean }> = {
  loading: { title: '원문을 불러오는 중이에요', reload: false },
  // PDF 받기는 30초 시간 제한이 있어 넘으면 failed 로 바뀐다(src/api/document.ts)
  checking: { title: '원문을 확인하고 있어요', reload: false },
  generating: { title: '원문을 만들고 있어요', sub: '다 만들면 바로 보여 드려요', reload: false },
  failed: { title: '원문을 받지 못했어요', sub: '인터넷 연결을 확인하고 다시 받아 주세요', reload: true },
  mismatch: { title: '받은 원문이 서버 원문과 달라요', sub: '다른 문서에 서명하지 않도록 다시 받아 주세요. 계속 다르면 다시 협상해 주세요', reload: true },
};

/** 역제안을 5번 다 써 「다시 협상」이 막혔을 때의 지문 다름 안내. 약속 취소는 이 화면 맨 아래에 있다 */
const MISMATCH_BLOCKED_SUB = '다른 문서에 서명하지 않도록 다시 받아 주세요. 계속 다르면 약속을 취소하고 새로 맺어 주세요';

/** 원문 자리 안내. noContent = 지문은 맞는데 원문 글(content)이 오지 않음(실제 API 가 가안 칸을 주기 전) */
function OriginalMessage({ state, reopenBlocked, noContent = false, busy, onReload }: { state: OriginalState; reopenBlocked: boolean; noContent?: boolean; busy: boolean; onReload: () => void }) {
  const message =
    state.kind === 'verified'
      ? noContent
        ? { title: '원문 글을 아직 보여 드릴 수 없어요', sub: '원문 확인은 마쳤어요', reload: false }
        : MESSAGES.checking
      : MESSAGES[state.kind];
  const sub = state.kind === 'mismatch' && reopenBlocked ? MISMATCH_BLOCKED_SUB : message.sub;
  return (
    <View style={styles.message} accessibilityLiveRegion="polite">
      <Text style={[styles.messageTitle, keepAll]}>{message.title}</Text>
      {sub ? <Text style={[styles.messageSub, keepAll]}>{sub}</Text> : null}
      {message.reload ? <Button label="다시 받기" kind="white" onPress={onReload} busy={busy} /> : null}
    </View>
  );
}
