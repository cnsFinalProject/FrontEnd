// 행 타일 안 한 줄: 왼쪽 아이콘 칩 + 제목 + 부연 한 줄 + 오른쪽 표시, 주인 진성민
// 흰 타일(Card) 안에 넣는다. right: check(끝남) / wait(기다림, 점 3개) / chevron(「›」 누르면 이동) / x(멈춤) / 다른 그림.
// 큰 값(Black 28 등)은 right 에 직접 넣는다. 「내 차례」 같은 알약은 right={<RowPill label="내 차례" />}.

import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Highlight } from './Highlight';
import { splitStrong } from './InfoPill';
import { CheckMark, CrossMark } from './Marks';
import { styles } from './Row.styles';
import { hangulWord, keepAll } from './textWrap';
import { colors, size } from './theme';

export type RowRight = 'check' | 'wait' | 'chevron' | 'x';

type Props = {
  title: string;
  sub?: string;
  /** sub 안에서 형광 밑줄을 칠 부분. 예: 「안 보내면 자동으로 취소돼요」의 「자동으로 취소」 */
  subMark?: string;
  /** 아이콘 칩 안 그림(24). 없으면 칩을 그리지 않는다 */
  icon?: ReactNode;
  /** warn = 봐야 할 것(노랑 칩, 남은 시간 등) */
  tone?: 'default' | 'warn';
  right?: RowRight | ReactNode;
  onPress?: () => void;
};

const RIGHT_LABEL: Record<RowRight, string | undefined> = { check: '끝남', wait: '기다리는 중', chevron: undefined, x: '멈춤' };

function isRowRight(value: unknown): value is RowRight {
  return value === 'check' || value === 'wait' || value === 'chevron' || value === 'x';
}

function RightMark({ kind }: { kind: RowRight }) {
  if (kind === 'check')
    return (
      <View style={[styles.circle, styles.check]}>
        <CheckMark size={size.checkIcon} color={colors.surface} />
      </View>
    );
  if (kind === 'wait')
    return (
      <View style={[styles.circle, styles.wait]}>
        <View style={styles.waitDot} />
        <View style={styles.waitDot} />
        <View style={styles.waitDot} />
      </View>
    );
  if (kind === 'x')
    return (
      <View style={[styles.circle, styles.cross]}>
        <CrossMark size={size.checkIcon} color={colors.danger} />
      </View>
    );
  return <Text style={styles.chevron}>›</Text>;
}

/** 행 타일 오른쪽 작은 알약(「내 차례」). Row 의 right 에만 쓴다 */
export function RowPill({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillLabel}>{label}</Text>
    </View>
  );
}

export function Row({ title, sub, subMark, icon, tone = 'default', right, onPress }: Props) {
  const rightLabel = isRowRight(right) ? RIGHT_LABEL[right] : undefined;
  // 오른쪽에 다른 그림(큰 값 등)을 넣으면 읽기 도구가 그 글도 읽게 라벨을 덮지 않는다
  const customRight = right != null && !isRowRight(right);
  // 부연 글과 오른쪽 표시가 같은 말이면(「기다리는 중」) 한 번만 읽는다
  const a11yLabel = customRight ? undefined : [title, sub, rightLabel === sub ? undefined : rightLabel].filter(Boolean).join(', ');
  const content = (
    <>
      {icon ? <View style={[styles.chip, tone === 'warn' && styles.chipWarn]}>{icon}</View> : null}
      <View style={styles.text}>
        <Text style={[styles.title, keepAll]} {...hangulWord}>
          {title}
        </Text>
        {sub ? (
          <Text style={[styles.sub, keepAll]} {...hangulWord}>
            {splitStrong(sub, subMark).map((part, index) => (index === 1 ? <Highlight key={index}>{part}</Highlight> : part))}
          </Text>
        ) : null}
      </View>
      {right != null ? <View style={styles.right}>{isRowRight(right) ? <RightMark kind={right} /> : right}</View> : null}
    </>
  );

  if (onPress)
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        style={({ pressed }) => [styles.root, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  return (
    <View style={styles.root} accessible accessibilityLabel={a11yLabel}>
      {content}
    </View>
  );
}
