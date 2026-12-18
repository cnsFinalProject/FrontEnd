// 협상 종료 한 틀(F3c, F3d 같이, 나중에 F3f 도), 피그마 1208 프론트 F3c 1258:3827, F3d 1258:3891 (12.16 머리 말풍선 규격), 주인 진성민
// 머리 = 왼쪽 수달 + 말풍선(작은 줄 = 끝난 때와 이유, 큰 문장 = 「도윤님과의 협상을 끝냈어요」),
// 판 = 확인 타일 「차용증은 만들지 않았어요」, 「오간 돈은 없어요」 + 판 아래 줄 「협상 기록은 12월 19일에 지워져요 | 마지막 조건 보기 ›」, 주 버튼 「홈으로」.
// 「다시 연결하기」는 없다(F-CTR-14, 팀 요청). 글은 hooks/endedView.ts 표가 고른다.

import { Pressable, Text, View } from 'react-native';

import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { CheckMark } from '@/ui/Marks';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { StepProgress } from '@/ui/StepProgress';
import { colors, size } from '@/ui/theme';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import type { EndedView } from '../hooks/endedView';
import { styles } from './EndedFrame.styles';

const FACTS = ['차용증은 만들지 않았어요', '오간 돈은 없어요'] as const;

type Props = {
  view: EndedView;
  /** 「협상 기록은 12월 19일에 지워져요」. 없으면 그 글만 숨긴다 */
  purge: string | null;
  onLastTerms: () => void;
  onHome: () => void;
};

export function EndedFrame({ view, purge, onLastTerms, onHome }: Props) {
  return (
    <Page title="협상 종료" progress={<StepProgress steps={CONNECT_STEPS} current={1} />} onBack={onHome}>
      <View style={styles.body}>
        <BubbleHeader otter="comfort" lead={{ kind: 'note', text: view.lead }} title={view.title} />
        <StepCard>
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
            {purge ? <Text style={styles.purge}>{purge}</Text> : <View style={styles.spacer} />}
            <Pressable
              onPress={onLastTerms}
              style={({ pressed }) => [styles.link, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="마지막 조건 보기"
            >
              <Text style={styles.linkText}>마지막 조건 보기 ›</Text>
            </Pressable>
          </View>
        </StepCard>
        <View style={styles.actions}>
          <Button label="홈으로" onPress={onHome} />
        </View>
      </View>
    </Page>
  );
}
