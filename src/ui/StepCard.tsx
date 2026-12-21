// 판(plate): 구역 하나 = 판 하나, 안에 흰 타일 1~3개, 주인 진성민
// 12.15 결은 머리줄(배지 + 구역 이름 + 「n / N」)이 없다. 옛 머리줄은 header 로만 켠다(F2a~F2d 12.10 틀).
// label = 판 머리 글 14 Bold, title = 판 제목 Jua 22(checked 면 왼쪽 체크 원, 피그마 F4a s4).

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { CheckMark } from './Marks';
import { styles } from './StepCard.styles';
import { colors, size } from './theme';

export type StepCardHeader = {
  /** 1부터 */
  index: number;
  /** 「n / N」의 N. 없으면 「n / N」을 그리지 않는다(12.10 F1h s3 처럼 막대 밖 구역) */
  total?: number;
  title: string;
  done?: boolean;
};

type Props = {
  children: ReactNode;
  /** 판 머리 글(14 Bold). 예: 「도움받을 곳」 */
  label?: string;
  /** 판 제목(Jua 22). 큰 문장이 판 밖에 있으면 쓰지 않는다 */
  title?: string;
  /** 판 제목 왼쪽 체크 원 */
  checked?: boolean;
  /** 옛 머리줄. 기본은 없음(12.15 결) */
  header?: StepCardHeader;
};

export function StepCard({ children, label, title, checked, header }: Props) {
  return (
    <View style={styles.root}>
      {header ? (
        <View style={styles.header} accessibilityRole="header">
          <View
            style={[styles.badge, header.done && styles.badgeDone]}
            accessible={Boolean(header.done)}
            accessibilityLabel={header.done ? '완료' : undefined}
          >
            {header.done ? (
              <CheckMark size={size.checkIcon} color={colors.surface} />
            ) : (
              <Text style={styles.badgeText}>{header.index}</Text>
            )}
          </View>
          <Text style={styles.headerTitle}>{header.title}</Text>
          {header.total ? <Text style={styles.headerMeta}>{`${header.index} / ${header.total}`}</Text> : null}
        </View>
      ) : null}
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {title ? (
        <View style={styles.titleRow}>
          {checked ? (
            <View style={styles.check} accessible accessibilityLabel="확인됨">
              <CheckMark size={size.checkIcon} color={colors.surface} />
            </View>
          ) : null}
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
        </View>
      ) : null}
      <View style={styles.body}>{children}</View>
    </View>
  );
}
