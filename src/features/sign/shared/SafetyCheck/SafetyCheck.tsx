// 서명 전 안전 확인 화면. 빌려주는 사람 F4a(lender/F4aSafetyCheck.tsx)와 빌리는 사람 F4h(borrower/F4hSafetyToSign)가 질문과 글을 넘겨 쓴다, 주인 진성민
// 피그마 1208 프론트 F4a 1258:3960 (본문 1848:1650, 12.15), F4h s1, s5 1258:32736. 아래 s 번호는 F4a 기준
// 한 긴 화면의 구역 다섯: s1~s3 질문 3개 > s4 앱이 확인한 것 > s5 서명 전에 알아둘 것. 답을 고르면 다음 질문으로 옮긴다.
// 「네」를 고르면 a1 → 「멈추기」 → API-CTR-20 STOPPED → F4b, F4m. 모두 통과하는 답이면 「서명하기」 → PASS → 원문 읽고 서명.
// 빌리는 사람 셋째 질문 「잘 모르겠어요」는 a4 → API-CTR-21 → 협상 화면. 역제안을 다 써서 풀 수 없으면(ReadAndSign 과 같은 까닭) 막고 이유와 「약속 취소」를 알린다.
// 질문은 그 상대와 처음 맺는 약속일 때만(firstWithPeer). 아니면 s4, s5 뒤에 바로 「서명하기」이고 답 없이 보낸다(F-CTR-15, 피그마에 그림 없음).
// 요청과 실패 안내는 shared/hooks/useSafetyFlow.ts, 어느 화면인지는 shared/SignRoute.tsx 가 상세로 고른다.

import { type ComponentRef, useRef } from 'react';
import { type LayoutChangeEvent, Pressable, type ScrollView, Text, View } from 'react-native';

import { moneyText } from '@/domain/money';
import { callName } from '@/domain/people';
import type { SafetyQuestion } from '@/domain/safetyQuestions';
import { Button } from '@/ui/Button';
import { ContextBand } from '@/ui/ContextBand';
import { Highlight } from '@/ui/Highlight';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { keepAll } from '@/ui/textWrap';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { counterUsedUp } from '../../../negotiate/shared/hooks/negotiateStage';
import { UnreadNotice } from '../../../negotiate/shared/parts/UnreadNotice';
import { useSafetyFlow } from '../hooks/useSafetyFlow';
import { AppChecksPlate, ThingsToKnowPlate } from '../parts/SafetyFacts';
import { SafetyQuestionPlate } from '../parts/SafetyQuestionPlate';
import { CancelContract, type CancelCopy, Renegotiate, StopSigning, UNSURE_REOPEN_BLOCKED } from '../parts/SignDialogs';
import type { SignScreenProps } from '../signScreen';
import { styles } from './SafetyCheck.styles';

type Props = SignScreenProps & {
  /** 처음 맺는 약속일 때 물을 질문 3개 */
  questions: readonly SafetyQuestion[];
  /** 맥락 띠에서 금액 뒤에 붙는 말. 예: 「빌려주는 약속」 */
  promise: string;
  /** 질문 아래 형광 줄. 어떤 답이면 어떻게 되는지 */
  rules: readonly string[];
  /** 질문 code → 질문 아래 한 줄 */
  hints?: Readonly<Record<string, string>>;
  /** a1 본문 */
  stopBody: string;
  cancelCopy: CancelCopy;
};

type Section = 0 | 1 | 2 | 'checks' | 'know';

/** 구역을 화면 위에서 조금 띄워 보인다 */
const SCROLL_GAP = 12;

export function SafetyCheck({ contractId, detail, sending, unread, ended, reloading, onReload, onHome, questions, promise, rules, hints, stopBody, cancelCopy }: Props) {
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
  const terms = detail.latestOffer?.terms;
  // 서버가 값을 주지 않으면 묻는 쪽으로 둔다
  const first = detail.firstWithPeer !== false;
  const locked = sending || unread || ended;
  const reopenBlocked = counterUsedUp(detail.counterRemaining);
  const flow = useSafetyFlow({
    contractId,
    offerId: detail.latestOffer?.offerId,
    questions: first ? questions : [],
    locked,
    reopenBlocked,
    onNext: (index) => scrollTo(index as Section),
  });
  const noticeOpen = unread || ended;

  const blocked = flow.wantsReopen && reopenBlocked;

  const actions = (
    <View style={styles.actions}>
      <Button
        label="서명하기"
        onPress={flow.submit}
        disabled={locked || !flow.ready}
        busy={flow.checking && flow.dialog === null}
        accessibilityHint={flow.ready ? undefined : blocked ? UNSURE_REOPEN_BLOCKED : '질문 3개에 모두 답하면 누를 수 있어요'}
      />
      {blocked ? <Text style={[styles.caption, keepAll]}>{UNSURE_REOPEN_BLOCKED}</Text> : null}
      <Button label="약속 취소" kind="text" danger onPress={flow.askCancel} disabled={locked} />
    </View>
  );

  return (
    <Page title="서명 전 안전 확인" progress={<StepProgress steps={CONNECT_STEPS} current={2} />} scrollRef={scrollRef}>
      <View style={styles.band}>
        <ContextBand name={peerName} line={terms ? `${moneyText(terms.amount)} ${promise}` : undefined} tag={first ? '처음 맺는 약속' : undefined} />
      </View>

      {first ? (
        <>
          <Text style={[styles.privacy, keepAll]}>답은 나만 보고, 상대에게 보이지 않아요</Text>
          {questions.map((question, index) => (
            <View key={question.code} style={styles.plate} onLayout={(event) => place(index as Section, event)}>
              <SafetyQuestionPlate
                index={index + 1}
                question={question}
                hint={hints?.[question.code]}
                answer={flow.answers[question.code]}
                onAnswer={(answer) => flow.choose(question.code, answer)}
                disabled={locked}
              />
            </View>
          ))}
          <View style={styles.rules}>
            {rules.map((rule) => (
              <Text key={rule} style={[styles.rule, keepAll]}>
                <Highlight>{rule}</Highlight>
              </Text>
            ))}
          </View>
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
        <ThingsToKnowPlate role={detail.myRole} amount={terms?.amount} />
        {first ? (
          <View style={styles.plateButton}>
            <Button label="확인했어요" onPress={() => scrollTo(2)} />
          </View>
        ) : null}
      </View>
      {first ? null : actions}

      <StopSigning visible={flow.dialog === 'stop' && !noticeOpen} busy={flow.checking} body={stopBody} onStop={flow.stop} onClose={flow.rechoose} />
      <Renegotiate
        visible={flow.dialog === 'reopen' && !noticeOpen && !reopenBlocked}
        busy={flow.reopening}
        round={detail.latestOffer?.round}
        peerCall={callName(peerName)}
        onReopen={flow.reopen}
        onClose={flow.rechoose}
      />
      <CancelContract visible={flow.dialog === 'cancel' && !noticeOpen} busy={flow.quitting} copy={cancelCopy} onCancel={flow.quit} onClose={flow.closeDialog} />
      <UnreadNotice visible={unread && !ended} busy={reloading} onReload={onReload} onHome={onHome} />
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
