// F6a a7 확인하고 있어요(결과 모름), 피그마 12.20 F6a 2308:1718(F6g 2339:1165 같음), 주인 탁유진
// PIN 뒤 결과가 5초(가안) 넘게 늦을 때, 또는 들어올 때 결과를 모르는 갚기(API-TR-03 pendingRepayment)가 있을 때 보이는 화면(알림창 아님).
// 머리 말풍선 「도윤님께 보낸 3만원 / 은행이 확인하고⏎있어요」(PIN 폰 수달), 판 「진행 상황」 세로 단계 3개와 안내 두 줄, 아래 고정 「약속 상세로」 → s1.
// 송금 기록을 확인하기 전에는 「보냈어요」 대신 「보냈는지 확인하고 있어요」 등 가안 글이다(domain checkingView, PR #119).
// 다시 보내기 버튼은 없다. 이 화면에 있는 동안 3초마다 조용히 결과를 본다(useRepayFlow): 다 갚으면 s4, 돈이 돌아오면 a6 알림창.

import { Text, View } from 'react-native';

import type { CheckingView } from '@/domain/repay';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { styles } from './A7Checking.styles';
import { styles as screen } from './F6aRepay.styles';
import { CheckingSteps } from './parts/CheckingSteps';

type Props = {
  title: string;
  view: CheckingView;
  onDetail: () => void;
};

export function A7Checking({ title, view, onDetail }: Props) {
  return (
    <Page title={title} footer={<Button label="약속 상세로" onPress={onDetail} />} onBack={onDetail}>
      <View style={screen.content}>
        <BubbleHeader lead={{ kind: 'note', text: view.bubble.lead }} title={view.bubble.title} otter="pin" otterSide="right" />
        <StepCard header={{ title: '진행 상황' }}>
          <CheckingSteps steps={view.steps} />
          <View style={styles.notes} accessibilityLiveRegion="polite">
            <Text style={styles.noteMain}>{view.note.main}</Text>
            <Text style={styles.noteSub}>{view.note.sub}</Text>
          </View>
        </StepCard>
      </View>
    </Page>
  );
}
