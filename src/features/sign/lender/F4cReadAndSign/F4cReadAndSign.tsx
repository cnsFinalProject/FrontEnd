// F4c 원문 읽고 서명, 피그마 「1208 프론트」 F4c 1258:4226(앞쪽 1860:2122, 12.15 A3), 빌려주는 사람(박도윤), 주인 진성민
// 4.4.3 앞 PR: s1 차용증 요약 → 「원문 보고 서명하기」로 s2 원문을 펼침, 「고칠 곳이 있어요, 다시 협상」 → a3 → API-CTR-21 → 협상 화면.
// 원문(API-DOC-01)은 앱이 받은 PDF 로 SHA-256 을 계산해 서버 지문과 같을 때만 종이를 보인다(shared/hooks/useOriginalDocument.ts).
// 뒤 PR(손서명, 필수 체크 2개, 포트원 인증, 서명 저장 API-CTR-22, 상대 기다림 s3, 체결 s4)이 오기 전까지 「인증하고 서명하기」는 꺼진 채 둔다.
// 「약속 취소」(a2, API-CTR-19 QUIT)는 서명 전에도 둔다. 피그마는 내 서명 뒤(s3)에만 있지만, 다른 기기에서 안전 확인을 마친 사람에게
// 「멈추려면 약속을 취소해 주세요」라고 안내하므로 이 화면에도 있어야 한다(#67 ce32911 에서 자리 표시에 둔 것을 옮김).
// 역제안을 5번 다 쓴 합의(상세 counterRemaining 0)는 「다시 협상」을 막고 이유를 보인다. 풀면 협상 화면에서 고친 조건을 보낼 수 없어
// (F3 쓰기 구역이 막음) 합의로 돌아갈 길도 없이 멈추기 때문이다. 풀 때 남은 수를 어떻게 할지는 명세에 없다(src/api/MISSING.md 「다시 협상 요청과 결과」).

import { type ComponentRef, useRef, useState } from 'react';
import { type LayoutChangeEvent, type ScrollView, Text, View } from 'react-native';

import { useMe } from '@/api/user';
import { signerLines } from '@/domain/originalPaper';
import { callName } from '@/domain/people';
import type { Contract } from '@/types';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { SignDocument } from '@/ui/sign/SignDocument';
import { StepProgress } from '@/ui/StepProgress';
import { keepAll } from '@/ui/textWrap';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { counterUsedUp } from '../../../negotiate/shared/hooks/negotiateStage';
import { UnreadNotice } from '../../../negotiate/shared/parts/UnreadNotice';
import type { OriginalState } from '../../shared/hooks/originalState';
import { useOriginalDocument } from '../../shared/hooks/useOriginalDocument';
import { useSafetyFlow } from '../../shared/hooks/useSafetyFlow';
import { SummaryCard } from '../../shared/parts/SummaryCard';
import { A2CancelContract } from '../F4aSafetyCheck/F4aSafetyCheck.dialogs';
import { A3Renegotiate } from './F4cReadAndSign.dialogs';
import { styles } from './F4cReadAndSign.styles';

type Props = {
  contractId: number;
  detail: Contract;
  /** 이 약속의 서명 단계 요청이 도는 중(앞서 연 화면에서 보낸 것 포함) */
  sending: boolean;
  /** 요청 뒤 상세를 다시 읽지 못함 */
  unread: boolean;
  /** 보는 도중 상대가 끝냄. 알림창은 SignRoute 가 띄우고 여기서는 버튼을 잠근다 */
  ended: boolean;
  reloading: boolean;
  onReload: () => void;
  onHome: () => void;
};

/** 펼친 원문을 화면 위에서 조금 띄워 보인다 */
const SCROLL_GAP = 12;

const noNext = () => undefined;

const REOPEN_BLOCKED = '역제안을 5번 다 써서 다시 협상할 수 없어요';

export function F4cReadAndSign({ contractId, detail, sending, unread, ended, reloading, onReload, onHome }: Props) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const originalTop = useRef<number | null>(null);
  const [opened, setOpened] = useState(false);
  const me = useMe();
  const doc = useOriginalDocument(contractId, detail.latestOffer?.offerId ?? 0);
  const locked = sending || unread || ended;
  const flow = useSafetyFlow({ contractId, questions: [], locked, onNext: noNext });
  const noticeOpen = unread || ended;
  // 역제안을 다 써서 풀면 고친 조건을 보낼 수 없다(null 은 모름이라 막지 않음, 협상 화면과 같은 기준)
  const reopenBlocked = counterUsedUp(detail.counterRemaining);

  // 요약의 이름도 원문(당사자 칸)에서 먼저 읽는다(F-CTR-16). 원문 글이 없을 때만 상세와 내 정보
  const parties = doc.original?.content?.parties ?? [];
  const peerName = parties.find((party) => party.role !== detail.myRole)?.name ?? detail.peer?.name ?? '상대';
  const peerCall = callName(peerName);
  const myName = parties.find((party) => party.role === detail.myRole)?.name ?? me.data?.name ?? '나';
  // 받은 PDF 가 서버 원문과 다르면 위 요약도 믿을 수 없어 흐리게 둔다
  const doubtful = doc.state.kind === 'mismatch';

  const openOriginal = () => {
    setOpened(true);
    // 이미 펼쳐져 있으면 그 자리로 옮긴다. 처음 펼치면 자리를 잰 뒤(onLayout) 옮긴다
    if (originalTop.current !== null) scrollRef.current?.scrollTo({ y: Math.max(0, originalTop.current - SCROLL_GAP), animated: true });
  };
  const placeOriginal = (event: LayoutChangeEvent) => {
    const first = originalTop.current === null;
    originalTop.current = event.nativeEvent.layout.y;
    if (first) scrollRef.current?.scrollTo({ y: Math.max(0, originalTop.current - SCROLL_GAP), animated: true });
  };

  const original = doc.original;
  return (
    <Page title="원문 읽고 서명" progress={<StepProgress steps={CONNECT_STEPS} current={2} />} scrollRef={scrollRef}>
      <View style={[styles.summary, doubtful && styles.doubtful]} accessibilityHint={doubtful ? '받은 원문이 서버 원문과 달라 확인되지 않은 요약이에요' : undefined}>
        {original ? (
          <SummaryCard terms={original.terms} myRole={detail.myRole} myName={myName} peerName={peerName} />
        ) : (
          <OriginalMessage state={doc.state} busy={doc.busy} onReload={() => void doc.reload()} />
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
            <View style={styles.paper}>
              <SignDocument
                contractNo={original.contractNo}
                terms={original.terms}
                content={original.content}
                signers={signerLines(original.content.parties, detail.myRole, detail.document?.signatures ?? [])}
              />
            </View>
          ) : (
            <OriginalMessage state={doc.state} noContent={doc.state.kind === 'verified'} busy={doc.busy} onReload={() => void doc.reload()} />
          )}
          <View style={styles.actions}>
            <Button label="인증하고 서명하기" onPress={noNext} disabled accessibilityHint="손서명과 본인 확인은 아직 열리지 않았어요" />
            <Text style={[styles.caption, keepAll]}>손서명과 본인 확인은 준비 중이에요</Text>
          </View>
        </View>
      ) : null}

      <View style={[styles.actions, styles.last]}>
        <Button label="약속 취소" kind="text" danger onPress={flow.askCancel} disabled={locked} />
      </View>

      <A3Renegotiate
        visible={flow.dialog === 'reopen' && !noticeOpen && !reopenBlocked}
        busy={flow.reopening}
        round={detail.latestOffer?.round}
        peerCall={peerCall}
        onReopen={() => flow.reopen(detail.latestOffer?.offerId ?? 0)}
        onClose={flow.closeDialog}
      />
      <A2CancelContract visible={flow.dialog === 'cancel' && !noticeOpen} busy={flow.quitting} peerCall={peerCall} onCancel={flow.quit} onClose={flow.closeDialog} />
      <UnreadNotice visible={unread && !ended} busy={reloading} onReload={onReload} onHome={onHome} />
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

/** 원문 자리 안내. noContent = 지문은 맞는데 원문 글(content)이 오지 않음(실제 API 가 가안 칸을 주기 전) */
function OriginalMessage({ state, noContent = false, busy, onReload }: { state: OriginalState; noContent?: boolean; busy: boolean; onReload: () => void }) {
  const message =
    state.kind === 'verified'
      ? noContent
        ? { title: '원문 글을 아직 보여 드릴 수 없어요', sub: '원문 확인은 마쳤어요', reload: false }
        : MESSAGES.checking
      : MESSAGES[state.kind];
  return (
    <View style={styles.message} accessibilityLiveRegion="polite">
      <Text style={[styles.messageTitle, keepAll]}>{message.title}</Text>
      {message.sub ? <Text style={[styles.messageSub, keepAll]}>{message.sub}</Text> : null}
      {message.reload ? <Button label="다시 받기" kind="white" onPress={onReload} busy={busy} /> : null}
    </View>
  );
}
