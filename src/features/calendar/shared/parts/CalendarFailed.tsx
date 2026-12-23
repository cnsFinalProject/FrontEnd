// 상환 캘린더를 불러오지 못함(e3, 피그마 F5f 2301:505): 가운데 수달과 판 「달력을 불러오지 못했어요」, 주인 탁유진
// 버튼은 홈 주 버튼 모양(56)이라 이 화면에서 그린다. 다시 읽는 동안은 잠그고 도는 표시를 보인다.
// 「이번 달로 돌아가기」는 피그마에 없는 버튼이다. 이 판에는 달 넘기기가 없어, 다른 달을 못 읽었을 때만 둔다(PR #85 리뷰).

import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { colors, size } from '@/ui/theme';

import { styles } from './CalendarFailed.styles';

const RETRY_LABEL = '다시 불러오기';

type Props = {
  onRetry: () => void;
  retrying: boolean;
  /** 이번 달로. 이번 달을 못 읽었으면 주지 않는다(버튼 없음) */
  onThisMonth?: () => void;
};

export function CalendarFailed({ onRetry, retrying, onThisMonth }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.otter}>
        <Otter pose="peekSweat" place="center" width={size.otterHomeEmpty} />
      </View>
      <View style={styles.plate}>
        <Text style={styles.title} accessibilityRole="alert">
          달력을 불러오지 못했어요
        </Text>
        <Text style={styles.sub}>잠시 뒤 다시 해 주세요</Text>
        <Pressable
          onPress={onRetry}
          disabled={retrying}
          accessibilityRole="button"
          accessibilityLabel={RETRY_LABEL}
          accessibilityState={{ disabled: retrying, busy: retrying }}
          style={({ pressed }) => [styles.button, pressed && !retrying && styles.pressed]}
        >
          {retrying ? <ActivityIndicator color={colors.surface} accessibilityLabel="처리 중" /> : <Text style={styles.label}>{RETRY_LABEL}</Text>}
        </Pressable>
        {onThisMonth ? (
          <View style={styles.back}>
            <Button kind="text" label="이번 달로 돌아가기" onPress={onThisMonth} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
