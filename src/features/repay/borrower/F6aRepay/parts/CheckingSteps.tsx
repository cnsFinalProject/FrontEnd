// a7 「진행 상황」 세로 단계 3개(보냈어요 → 은행이 확인하고 있어요 → 도윤님 계좌에 도착), 12.20 F6a 2308:1776, 주인 탁유진
// 글과 단계 상태는 domain(checkingView)이 정한다(송금 기록을 확인하기 전에는 첫 단계가 「보냈는지 확인하고 있어요」). 시각은 서버 송금 상태의 요청 시각이다.

import { Text, View } from 'react-native';

import type { CheckingStep } from '@/domain/repay';
import { CheckMark } from '@/ui/Marks';
import { colors, size } from '@/ui/theme';

import { styles } from './CheckingSteps.styles';

const STATE_TEXT: Record<CheckingStep['state'], string> = { done: '끝남', now: '지금', todo: '아직' };

export function CheckingSteps({ steps }: { steps: readonly CheckingStep[] }) {
  return (
    <View style={styles.root}>
      {steps.map((step, index) => {
        const last = index === steps.length - 1;
        return (
          <View key={step.title} style={styles.step} accessible accessibilityLabel={`${STATE_TEXT[step.state]}, ${step.title}, ${step.sub}`}>
            <View style={styles.rail}>
              <View style={[styles.mark, step.state === 'done' ? styles.markDone : step.state === 'now' ? styles.markNow : styles.markTodo]}>
                {step.state === 'done' ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}
                {step.state === 'now' ? <View style={styles.dot} /> : null}
              </View>
              {last ? null : <View style={[styles.link, step.state === 'done' ? styles.linkDone : styles.linkLater]} />}
            </View>
            <View style={[styles.texts, last && styles.textsLast]}>
              <Text style={[styles.title, step.state === 'now' && styles.titleNow, step.state === 'todo' && styles.titleTodo]}>{step.title}</Text>
              <Text style={styles.sub}>{step.sub}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
