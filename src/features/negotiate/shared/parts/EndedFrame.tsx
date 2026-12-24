// 협상 종료 한 틀(F3c, F3d, F3f 같이), 피그마 1208 프론트 F3c 1258:3827, F3d 1258:3891, F3f 1258:15300 (12.16 머리 말풍선 규격), 주인 진성민
// 머리 = 왼쪽 수달 + 말풍선. F3c, F3d 는 작은 줄(끝난 때) + 큰 문장, F3f 는 누가 + 무슨 일 + 끝난 때.
// 판 = 이유 타일(F3f 만) + 확인 타일 「차용증은 만들지 않았어요」, 「오간 돈은 없어요」 + 판 아래 줄 「협상 기록은 12월 19일에 지워져요 | 마지막 조건 보기 ›」, 주 버튼 「홈으로」.
// 지우는 때가 지났으면(열어 둔 사이 포함, 그 시각에 맞춰 hooks/usePurgeNow.ts) 「협상 기록이 지워졌어요」만 두고 「마지막 조건 보기」와 이유 타일의 「…에 보낸 역제안」은 뺀다.
// 「다시 연결하기」는 없다(F-CTR-14, 팀 요청). 글은 hooks/endedView.ts 표가 고른다. 이동은 한 번만(두 번 눌러도 기록이 두 번 열리지 않게).
// 앱바 뒤로는 홈. 알림함에서 열었으면(from) 앱바 뒤로와 안드로이드 뒤로가 알림함이다(다른 알림을 이어서 봄, 12.24 결정). 「홈으로」는 늘 홈.

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';

import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CheckMark, ClockMark } from '@/ui/Marks';
import { Page } from '@/ui/Page';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';
import { StepProgress } from '@/ui/StepProgress';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { ClearIcon } from '../../../connect/shared/parts/ConnectIcons';
import { type EndedReasonRow, type EndedView, purgeNote } from '../hooks/endedView';
import { usePurgeNow } from '../hooks/usePurgeNow';
import { styles } from './EndedFrame.styles';
import { PauseIcon, UnlinkIcon } from './NegotiateIcons';

const FACTS = ['차용증은 만들지 않았어요', '오간 돈은 없어요'] as const;
const REASON_ICON = { clock: ClockMark, cross: ClearIcon, unlink: UnlinkIcon, pause: PauseIcon } satisfies Record<EndedReasonRow['icon'], unknown>;

/** 협상 종료를 연 화면: inbox = 알림함(F9a, F9b) */
export type EndedFrom = 'inbox';

type Props = {
  contractId: number;
  view: EndedView;
  /** 협상 기록을 지우는 때(API-CTR-02). 없으면 그 글만 숨긴다 */
  offersPurgeAt: string | null | undefined;
  /** 알림함에서 열었으면 inbox. 없으면 뒤로는 홈 */
  from?: EndedFrom;
};

function Header({ view }: { view: EndedView }) {
  if (view.screen === 'F3f') return <BubbleHeader otter={view.otter} lead={view.lead} title={view.title} foot={view.foot} />;
  return <BubbleHeader otter="comfort" lead={{ kind: 'note', text: view.lead }} title={view.title} />;
}

export function EndedFrame({ contractId, view, offersPurgeAt, from }: Props) {
  const router = useRouter();
  const navigateOnce = useNavigateOnce();
  const purge = purgeNote(offersPurgeAt, usePurgeNow(offersPurgeAt));
  const reason = view.screen === 'F3f' ? view.reason : null;
  // 언제 무엇을 보냈는지는 협상 기록이라, 지운 뒤에는 숨긴다
  const reasonSub = reason?.sub ?? (purge?.purged ? undefined : reason?.sentSub);
  const ReasonIcon = reason ? REASON_ICON[reason.icon] : null;

  const goHome = () => navigateOnce(() => router.dismissTo('/(tabs)/home'));
  // 쌓인 알림함으로 돌아가 칸, 칩, 스크롤이 그대로다. 주소로 바로 열어 돌아갈 곳이 없으면 알림함을 연다(영수증 F6fReceipt 와 같은 방식)
  const toInbox = useCallback(
    () =>
      navigateOnce(() => {
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/inbox');
      }),
    [navigateOnce, router],
  );
  // 알림함에서 열지 않았으면 안드로이드 뒤로 키는 기기 기본 동작 그대로
  useFocusEffect(
    useCallback(() => {
      if (from !== 'inbox') return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        toInbox();
        return true;
      });
      return () => sub.remove();
    }, [from, toInbox]),
  );
  const openTerms = () => navigateOnce(() => router.push({ pathname: '/contract/[id]/negotiate/history', params: { id: String(contractId) } }));

  return (
    <Page title="협상 종료" progress={<StepProgress steps={CONNECT_STEPS} current={view.screen === 'F3f' ? view.step : 1} />} onBack={from === 'inbox' ? toInbox : goHome}>
      <View style={styles.body}>
        <Header view={view} />
        <StepCard>
          {reason && ReasonIcon ? (
            <Card>
              <Row title={reason.title} sub={reasonSub} icon={<ReasonIcon size={size.icon} color={colors.action} />} />
            </Card>
          ) : null}
          <View style={styles.facts}>
            {FACTS.map((fact) => (
              <View key={fact} style={styles.fact} accessible accessibilityLabel={fact}>
                <View style={styles.check}>
                  <CheckMark size={size.checkIcon} color={colors.surface} />
                </View>
                <Text style={styles.factText}>{fact}</Text>
              </View>
            ))}
          </View>
          <View style={styles.foot}>
            {purge ? <Text style={[styles.purge, keepAll]} {...hangulWord}>{purge.text}</Text> : <View style={styles.spacer} />}
            {purge?.purged ? null : (
              <Pressable
                onPress={openTerms}
                style={({ pressed }) => [styles.link, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="마지막 조건 보기"
              >
                <Text style={styles.linkText}>마지막 조건 보기 ›</Text>
              </Pressable>
            )}
          </View>
        </StepCard>
        <View style={styles.actions}>
          <Button label="홈으로" onPress={goHome} />
        </View>
      </View>
    </Page>
  );
}
