// 내 정보 줄 타일: 아이콘 원 + 제목 + 오른쪽(글, 큰 값, 화살표, 스위치), 주인 탁유진
// 12.10 F10a 줄(342x60 r18, 아이콘 원 38 왼쪽 14, 제목 Bold 16 왼쪽 64, 「›」 오른쪽 19).
// onPress 가 있으면 누르는 줄(오른쪽 「›」), 없으면 오른쪽 부품(스위치)만 누른다.
// 둘 다 있으면(「상환 알림」) 아이콘과 글 자리를 누르면 onPress, 오른쪽 부품은 따로 누른다(서로 안에 들어 있지 않아 같이 눌리지 않음). 「›」는 피그마처럼 없다.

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
  /** control 과 onPress 가 같이 있을 때 글 자리를 읽는 이름. 예: 「상환 알림 설정 보기」(스위치 이름과 다르게) */
  pressLabel?: string;
  onPress?: () => void;
};

export function MenuRow({ title, icon, value, count, control, pressLabel, onPress }: Props) {
  const lead = (
    <>
      <View style={styles.icon}>{icon}</View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    </>
  );
  if (onPress && control) {
    return (
      <View style={[styles.root, styles.split]}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={pressLabel ?? title}
          style={({ pressed }) => [styles.lead, pressed && styles.pressed]}
        >
          {lead}
        </Pressable>
        {control}
      </View>
    );
  }
  const content = (
    <>
      {lead}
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
