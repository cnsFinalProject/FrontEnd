// F10f s4 탈퇴 완료(4 / 4): 「탈퇴했어요」 + 「맺은 차용증은 상대를 위해 보관해요」 → 「처음으로」(F1a s1). 주인 탁유진

import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';

import { styles } from './F10fWithdraw.styles';

export function S4Done({ onStart }: { onStart: () => void }) {
  return (
    <StepCard header={{ index: 4, total: 4, title: '탈퇴 완료', done: true }}>
      <View style={[styles.tile, styles.doneTile]} accessibilityLiveRegion="polite">
        <Text style={styles.doneTitle} accessibilityRole="header">
          탈퇴했어요
        </Text>
        <Text style={styles.note}>맺은 차용증은 상대를 위해 보관해요</Text>
      </View>
      <Button label="처음으로" onPress={onStart} />
    </StepCard>
  );
}
