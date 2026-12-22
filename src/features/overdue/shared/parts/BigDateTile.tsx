// 큰 날짜 타일: 제목 Bold 16 → 가운데 큰 글(Black 38 날짜, 또는 Jua 24 문장) → 아래 표 줄들, 주인 탁유진(12번)
// 피그마 12.20 F8b s4 2342:355 「갚을 날 3/5(금)」, F8d s2 2349:331 「갚기로 한 날」, s3 2349:367 「약속 조건은 그대로예요」, b1 2349:942 「새로 알린 날」.

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { styles } from './BigDateTile.styles';

type Props = {
  title: string;
  big: string;
  /** date 큰 날짜(Black 38), sentence 큰 문장(Jua 24) */
  kind?: 'date' | 'sentence';
  children?: ReactNode;
};

export function BigDateTile({ title, big, kind = 'date', children }: Props) {
  return (
    <View style={styles.root}>
      <View accessible accessibilityLabel={`${title} ${big}`}>
        <Text style={styles.title}>{title}</Text>
        <Text style={kind === 'date' ? styles.date : styles.sentence}>{big}</Text>
      </View>
      {children ? <View style={styles.rows}>{children}</View> : null}
    </View>
  );
}
