// 내 정보 줄 타일: 아이콘 원 + 제목 + 오른쪽(글, 큰 값, 화살표, 스위치), 주인 탁유진
// 12.10 F10a 줄(342x60 r18, 아이콘 원 38 왼쪽 14, 제목 Bold 16 왼쪽 64, 「›」 오른쪽 19).
// onPress 가 있으면 누르는 줄(오른쪽 「›」), 없으면 오른쪽 부품(스위치)만 누른다.

import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { styles } from './MenuRow.styles';

type Props = {
  title: string;
  icon: ReactNode;
  /** 오른쪽 작은 글(「연결 안 됨」) */
  value?: string;
  /** 오른쪽 큰 값(「4건」) */
  count?: string | null;
  /** 오른쪽 부품(스위치). 이때는 줄 전체가 버튼이 아니다 */
  control?: ReactNode;
  onPress?: () => void;
};

export function MenuRow({ title, icon, value, count, control, onPress }: Props) {
  const content = (
    <>
      <View style={styles.icon}>{icon}</View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {count ? <Text style={styles.count}>{count}</Text> : null}
      {control ?? null}
      {onPress ? (
        <Text style={styles.chevron} aria-hidden>
          ›
        </Text>
      ) : null}
    </>
  );
  if (onPress) {
    const label = [title, value, count].filter(Boolean).join(', ');
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [styles.root, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  }
  return <View style={styles.root}>{content}</View>;
}
