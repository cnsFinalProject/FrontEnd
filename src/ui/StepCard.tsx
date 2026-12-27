// 판(plate): 구역 하나 = 판 하나, 안에 흰 타일 1~3개, 주인 진성민
// 12.15 결은 머리줄(배지 + 구역 이름 + 「n / N」)이 없다. 옛 머리줄은 header 로만 켠다(F2a~F2d 12.10 틀).
// label = 판 머리 글 14 Bold, title = 판 제목 Jua 22(checked 면 왼쪽 체크 원, 피그마 F4a s4).
// 머리줄에 번호(index)를 주지 않으면 배지 없이 이름만 그린다(12.19 F5b 2235:1276 「받은 돈」, 줄 높이는 배지 자리 24 그대로).

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { CheckMark } from './Marks';
import { styles } from './StepCard.styles';
import { colors, size } from './theme';

export type StepCardHeader = {
  /** 1부터. 없으면 번호 배지와 「n / N」 없이 이름만(done 이면 체크 배지는 그린다) */
  index?: number;
  /** 「n / N」의 N. 없으면 「n / N」을 그리지 않는다(12.10 F1h s3 처럼 막대 밖 구역) */
  total?: number;
  title: string;
  done?: boolean;
  /** 번호 배지를 올리브 면 + Bold 13 으로(12.18 F1m 2176:3223). 기본은 카키 + Bold 11(12.10 틀) */
  strong?: boolean;
  /** 구역 이름 바로 옆 표시. 예: 「AI 도우미」(12.22 F5d 2444:163, 탁유진 더함). 없으면 그리지 않는다 */
  mark?: ReactNode;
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
          {header.done || header.index !== undefined ? (
            <View
              style={[styles.badge, (header.done || header.strong) && styles.badgeDone]}
              accessible={Boolean(header.done)}
              accessibilityLabel={header.done ? '완료' : undefined}
            >
              {header.done ? (
                <CheckMark size={size.checkIcon} color={colors.surface} />
              ) : (
                <Text style={[styles.badgeText, header.strong && styles.badgeTextStrong]}>{header.index}</Text>
              )}
            </View>
          ) : null}
          <Text style={[styles.headerTitle, header.mark ? styles.headerTitleTight : null]}>{header.title}</Text>
          {header.mark ? <View style={styles.headerMark}>{header.mark}</View> : null}
          {header.total && header.index !== undefined ? <Text style={styles.headerMeta}>{`${header.index} / ${header.total}`}</Text> : null}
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
