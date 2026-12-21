// F6a s2 보낼 돈 확인, 피그마 12.20 F6a 2308:259(F6g 2339:204 같음), 주인 탁유진
// 머리 말풍선 「2-2회차 갚기 / 도윤님께 3만원⏎보낼게요」(오른쪽 돈 건네는 수달 140, 2308:255), 판 「보낼 돈 확인」(2 / 5) 안에 보낼 돈 타일(SendSummary).
// 아래 고정 「PIN으로 한 번 더 확인해요」 + 주 「3만원 보내기」 → s3 PIN. 금액 입력칸은 없다(회차 금액 그대로).
// 알림창을 닫고 돌아와 회차를 다시 읽는 동안(waiting)은 버튼을 잠근다. 뒤로 → s1 약속 상세.

import { Text, View } from 'react-native';

import type { SendSummaryView } from '@/domain/repay';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { size } from '@/ui/theme';

import { SendSummary } from '../../shared/parts/SendSummary';
import { styles } from './F6aRepay.styles';

type Props = {
  title: string;
  bubble: { lead: string; title: string };
  summary: SendSummaryView;
  /** 「3만원 보내기」 */
  sendLabel: string;
  /** 회차를 다시 읽는 중: 버튼 잠금 */
  waiting: boolean;
  onSend: () => void;
  onBack: () => void;
};

export function S2Confirm({ title, bubble, summary, sendLabel, waiting, onSend, onBack }: Props) {
  const footer = (
    <View style={styles.footer}>
      <Text style={styles.footerHint}>PIN으로 한 번 더 확인해요</Text>
      <Button label={sendLabel} onPress={onSend} disabled={waiting} accessibilityHint="PIN을 누르는 화면으로 가요" />
    </View>
  );
  return (
    <Page title={title} footer={footer} onBack={onBack}>
      <View style={styles.content}>
        <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="handMoney" otterWidth={size.otterHand} otterSide="right" />
        <StepCard header={{ index: 2, total: 5, title: '보낼 돈 확인' }}>
          <SendSummary view={summary} />
        </StepCard>
      </View>
    </Page>
  );
}
