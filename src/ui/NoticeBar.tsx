// 도착 띠: 상대 행동이 도착했다는 알림 + 「바로 보기 ›」, 주인 진성민
// 예: F2a 「하린님이 QR을 찍었어요」, F3 「하린님이 조건을 보냈어요」, F4h 「도윤님이 서명했어요」(frontend.md 화면 사이 이동).
// 띠 전체를 누르면 onPress. progress(0~1)를 주면 아래 노랑 줄로 남은 시간을 보여 준다.

import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { styles } from './NoticeBar.styles';
import { hangulWord, keepAll } from './textWrap';

type Props = {
  text: string;
  onPress: () => void;
  /** 기본 「바로 보기」 */
  actionLabel?: string;
  /** 글 앞 그림(종 등) */
  icon?: ReactNode;
  /** 0~1, 아래 줄 길이 */
  progress?: number;
  /** 「바로 보기」와 아래 줄 색. gold(기본) 노랑, blue 연파랑(비대면 계약 F2b, F2c) */
  tone?: 'gold' | 'blue';
};

export function NoticeBar({ text, onPress, actionLabel = '바로 보기', icon, progress, tone = 'gold' }: Props) {
  const blue = tone === 'blue';
  const ratio = progress == null ? undefined : Math.min(1, Math.max(0, progress));
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${text}, ${actionLabel}`}
      accessibilityLiveRegion="polite"
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
    >
      {icon}
      <Text style={[styles.text, keepAll]} {...hangulWord}>
        {text}
      </Text>
      <Text style={[styles.action, blue && styles.actionBlue]}>{`${actionLabel} ›`}</Text>
      {ratio != null ? <View style={[styles.progress, blue && styles.progressBlue, { width: `${ratio * 100}%` }]} /> : null}
    </Pressable>
  );
}
