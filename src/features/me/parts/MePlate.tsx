// 내 정보 판: 판 머리(번호 원 선택 + Jua 17) + 안의 타일들, 주인 탁유진
// 12.10 F10a 「돈과 알림」 판(366 r28, 머리 위 15 왼쪽 18, 타일 사이 8), F10b 「1 지금 계좌」 판(번호 원 24).
// 판 면과 두께는 src/ui StepCard 와 같은 토큰(12.15 결)을 쓴다. StepCard 머리줄은 「n / N」이 붙어 따로 둔다.

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { styles } from './MePlate.styles';

type Props = {
  title: string;
  /** 단계 번호(F10b 1, 2). 없으면 번호 원 없이 */
  index?: number;
  children: ReactNode;
};

export function MePlate({ title, index, children }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.head} accessibilityRole="header" accessible accessibilityLabel={index ? `${index}단계 ${title}` : title}>
        {index ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{index}</Text>
          </View>
        ) : null}
        <Text style={styles.title}>{title}</Text>
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  );
}
