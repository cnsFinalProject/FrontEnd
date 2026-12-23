// F10h 「이렇게 알려요」: 알림이 오는 날을 점으로, 갚는 날은 노란 테두리 원으로 잇는다, 주인 탁유진
// 피그마 1208 F10h 2188:3425(켜짐), 2188:3477(꺼짐, 카드 전체를 흐리게). 날은 서버 daysBefore 로 그려 칸 수가 바뀌어도 같은 폭으로 나눈다.

import { Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { alertDaysLabel } from '@/domain/me';
import { borderWidth, colors } from '@/ui/theme';

import { styles } from './AlertDays.styles';

/** 점선 길이와 사이(피그마 2188:3500) */
const DASH = '5 3';

export function AlertDays({ days, on }: { days: readonly number[]; on: boolean }) {
  return (
    <View style={[styles.root, !on && styles.off]} accessible accessibilityLabel={on ? alertDaysLabel(days) : `상환 알림이 꺼져 있어요. 켜면 ${alertDaysLabel(days)}`}>
      <Text style={styles.title}>이렇게 알려요</Text>
      <View style={styles.line}>
        {days.map((day, index) => (
          <View key={day} style={styles.cell}>
            <View style={styles.track}>
              {index < days.length - 1 ? (
                <View style={styles.bar} />
              ) : (
                <View style={styles.dash}>
                  <Svg width="100%" height={borderWidth.selected}>
                    <Line x1="0" y1={borderWidth.selected / 2} x2="100%" y2={borderWidth.selected / 2} stroke={colors.alertDash} strokeWidth={borderWidth.selected} strokeDasharray={DASH} />
                  </Svg>
                </View>
              )}
              <View style={styles.dot} />
            </View>
            <Text style={styles.day}>{`${day}일 전`}</Text>
          </View>
        ))}
        <View style={styles.cell}>
          <View style={styles.track}>
            <View style={styles.goal} />
          </View>
          <Text style={[styles.day, styles.goalText]}>갚는 날</Text>
        </View>
      </View>
    </View>
  );
}
