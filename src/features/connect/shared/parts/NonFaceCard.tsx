// 비대면 연파랑 카드: 파랑 그림 타일 + 큰 문장 + 작은 글 + 시각 줄, F2b s2(초대 보냄)와 ConnectedCard(연결됨)가 쓴다. 주인 진성민
// 피그마 1208 프론트 F2b 1258:25392 s2, s3.

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './NonFaceCard.styles';

type Props = {
  icon: ReactNode;
  title: string;
  /** 큰 문장 아래 작은 글(상대 아이디) */
  sub?: string;
  /** 「남은 시간 2:59」, 「연결 18:40」. 값이 없으면 줄을 숨긴다 */
  time?: { label: string; value: string | null };
};

export function NonFaceCard({ icon, title, sub, time }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.tile} aria-hidden>
        {icon}
      </View>
      <Text style={[styles.big, keepAll]} {...hangulWord}>
        {title}
      </Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      {time?.value ? (
        <Text style={styles.time} accessibilityLabel={`${time.label} ${time.value}`}>
          {`${time.label} `}
          <Text style={styles.timeValue}>{time.value}</Text>
        </Text>
      ) : null}
    </View>
  );
}
