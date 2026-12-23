// 표 한 줄 44: 왼쪽 이름 Medium 13 #5B6150, 오른쪽 값 Bold 14 #101B38(또는 알약), 위에 점선, 주인 탁유진(12번)
// 피그마 12.20 F8b s4 2342:358 「알린 날 | 3/1(월)」, F8d s2 2349:334 「원래 받을 날 | 2/28(일)」(지난 날만 빨강).

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { DashedLine } from '@/ui/DashedLine';

import { styles } from './InfoRow.styles';

type Props = {
  label: string;
  /** 글 값. right 를 주면 쓰지 않는다 */
  value?: string;
  /** 지난 날짜(빨강) */
  late?: boolean;
  /** 값 대신 그릴 것(작은 연체 알약) */
  right?: ReactNode;
  /** 읽기 도구 글. 없으면 「이름 값」 */
  accessibilityLabel?: string;
  /** 위 점선을 그리지 않는다(타일 첫 줄) */
  noLine?: boolean;
};

export function InfoRow({ label, value, late, right, accessibilityLabel, noLine }: Props) {
  return (
    <View>
      {noLine ? null : <DashedLine />}
      <View style={styles.row} accessible accessibilityLabel={accessibilityLabel ?? `${label} ${value ?? ''}`}>
        <Text style={styles.label}>{label}</Text>
        {right ?? <Text style={[styles.value, late ? styles.late : null]}>{value}</Text>}
      </View>
    </View>
  );
}
