// F4a 서명 전 안전 확인, 피그마 1208 프론트 F4a 1258:3960 (본문 1848:1650, 12.15), 빌려주는 사람(박도윤) 화면, 주인 진성민
// 한 긴 화면의 구역 다섯: s1~s3 질문 3개 > s4 앱이 확인한 것 > s5 서명 전에 알아둘 것. 답을 고르면 다음 질문으로 옮긴다.
// 「네」를 고르면 a1 → 「멈추기」 → API-CTR-20 STOPPED → F4b. 모두 「아니요」면 「서명하기」 → PASS → 원문 읽고 서명(F4c).
// 질문은 그 상대와 처음 맺는 약속일 때만(firstWithPeer). 아니면 s4, s5 뒤에 바로 「서명하기」이고 답 없이 보낸다(F-CTR-15, 피그마에 그림 없음).
// 요청과 실패 안내는 shared/hooks/useSafetyFlow.ts, 어느 화면인지는 shared/SignRoute.tsx 가 상세로 고른다.

import { useRouter } from 'expo-router';
import { type ComponentRef, useRef } from 'react';
import { type LayoutChangeEvent, Pressable, type ScrollView, Text, View } from 'react-native';

import { moneyText } from '@/domain/money';
import { callName } from '@/domain/people';
import { LENDER_QUESTIONS } from '@/domain/safetyQuestions';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { Contract } from '@/types';
import { Button } from '@/ui/Button';
import { ContextBand } from '@/ui/ContextBand';
import { Highlight } from '@/ui/Highlight';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { keepAll } from '@/ui/textWrap';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { UnreadNotice } from '../../../negotiate/shared/parts/UnreadNotice';
import { useSafetyFlow } from '../../shared/hooks/useSafetyFlow';
import { AppChecksPlate, ThingsToKnowPlate } from '../../shared/parts/SafetyFacts';
import { SafetyQuestionPlate } from '../../shared/parts/SafetyQuestionPlate';
import { A1StopSigning, A2CancelContract, PeerEnded } from './F4aSafetyCheck.dialogs';
import { styles } from './F4aSafetyCheck.styles';

type Props = {
  contractId: number;
  detail: Contract;
  /** 이 약속의 서명 단계 요청이 도는 중(앞서 연 화면에서 보낸 것 포함) */
  sending: boolean;
  /** 요청 뒤 상세를 다시 읽지 못함 */
  unread: boolean;
  /** 보는 도중 상대가 끝냄 */
  ended: boolean;
  reloading: boolean;
  onReload: () => void;
  onHome: () => void;
};

type Section = 0 | 1 | 2 | 'checks' | 'know';

/** 구역을 화면 위에서 조금 띄워 보인다 */
const SCROLL_GAP = 12;

export function F4aSafetyCheck({ contractId, detail, sending, unread, ended, reloading, onReload, onHome }: Props) {
  const router = useRouter();
  const go = useNavigateOnce();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const tops = useRef<Partial<Record<Section, number>>>({});
  const scrollTo = (section: Section) => {
    const y = tops.current[section];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - SCROLL_GAP), animated: true });
  };
  const place = (section: Section, event: LayoutChangeEvent) => {
    tops.current[section] = event.nativeEvent.layout.y;
  };

  const peerName = detail.peer?.name ?? '상대';
  const peerCall = callName(peerName);
  const terms = detail.latestOffer?.terms;
  // 서버가 값을 주지 않으면 묻는 쪽으로 둔다
  const first = detail.firstWithPeer !== false;
  const locked = sending || unread || ended;
  const flow = useSafetyFlow({
    contractId,
    questions: first ? LENDER_QUESTIONS : [],
    locked,
    onNext: (index) => scrollTo(index as Section),
  });
  const noticeOpen = unread || ended;

  const actions = (
    <View style={styles.actions}>
      <Button
        label="서명하기"
        onPress={flow.submit}
        disabled={locked || !flow.ready}
        busy={flow.checking && flow.dialog === null}
        accessibilityHint={flow.ready ? undefined : '질문 3개에 모두 답하면 누를 수 있어요'}
      />
      <Button label="약속 취소" kind="text" danger onPress={flow.askCancel} disabled={locked} />
    </View>
  );

  return (
    <Page title="서명 전 안전 확인" progress={<StepProgress steps={CONNECT_STEPS} current={2} />} scrollRef={scrollRef}>
      <View style={styles.band}>
        <ContextBand name={peerName} line={terms ? `${moneyText(terms.amount)} 빌려주는 약속` : undefined} tag={first ? '처음 맺는 약속' : undefined} />
      </View>

      {first ? (
        <>
          <Text style={[styles.privacy, keepAll]}>답은 나만 보고, 상대에게 보이지 않아요</Text>
          {LENDER_QUESTIONS.map((question, index) => (
            <View key={question.code} style={styles.plate} onLayout={(event) => place(index as Section, event)}>
              <SafetyQuestionPlate
                index={index + 1}
                question={question}
                answer={flow.answers[question.code]}
                onAnswer={(answer) => flow.choose(question.code, answer)}
                disabled={locked}
              />
            </View>
          ))}
          <Text style={[styles.rule, keepAll]}>
            <Highlight>하나라도 「네」를 고르면 서명을 멈춰요</Highlight>
          </Text>
          <View style={styles.links}>
            <JumpLink label="앱이 확인한 것" onPress={() => scrollTo('checks')} />
            <JumpLink label="알아둘 것 3가지" onPress={() => scrollTo('know')} />
          </View>
          {actions}
        </>
      ) : null}

      <View style={[styles.plate, styles.facts]} onLayout={(event) => place('checks', event)}>
        <AppChecksPlate checks={detail.checks} round={detail.latestOffer?.round} />
        {first ? (
          <View style={styles.plateButton}>
            <Button label="질문으로 돌아가기" onPress={() => scrollTo(2)} />
          </View>
        ) : null}
      </View>
      <View style={[styles.plate, styles.facts, styles.last]} onLayout={(event) => place('know', event)}>
        <ThingsToKnowPlate amount={terms?.amount} />
        {first ? (
          <View style={styles.plateButton}>
            <Button label="확인했어요" onPress={() => scrollTo(2)} />
          </View>
        ) : null}
      </View>
      {first ? null : actions}

      <A1StopSigning visible={flow.dialog === 'stop' && !noticeOpen} busy={flow.checking} onStop={flow.stop} onClose={flow.rechoose} />
      <A2CancelContract visible={flow.dialog === 'cancel' && !noticeOpen} busy={flow.quitting} peerCall={peerCall} onCancel={flow.quit} onClose={flow.closeDialog} />
      <UnreadNotice visible={unread && !ended} busy={reloading} onReload={onReload} onHome={onHome} />
      <PeerEnded
        visible={ended}
        onShow={() => go(() => router.replace({ pathname: '/contract/[id]/negotiate', params: { id: String(contractId) } }))}
        onHome={onHome}
      />
    </Page>
  );
}

/** 같은 화면 아래 구역으로 내려가는 테두리 알약 「앱이 확인한 것 ›」 */
function JumpLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <Text style={[styles.linkText, keepAll]}>{label}</Text>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}
