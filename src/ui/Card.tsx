// 흰 타일: 판 안에 놓는 흰 입체 면, 주인 진성민
// divided 면 안의 줄 사이에 1px 선(#EEEFE6). 행 타일은 <Card><Row /></Card>, 선택지 여러 줄은 <Card divided>.

import { Children, Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

import { styles } from './Card.styles';

type Props = {
  children: ReactNode;
  /** 안의 줄 사이에 선 */
  divided?: boolean;
  /** 안쪽 여백 16. Row 처럼 여백을 스스로 가진 줄을 넣을 때는 끈다 */
  padded?: boolean;
};

export function Card({ children, divided, padded }: Props) {
  const items = Children.toArray(children);
  return (
    <View style={[styles.root, padded && styles.padded]}>
      {divided
        ? items.map((child, index) => (
            <Fragment key={index}>
              {index > 0 ? <View style={styles.divider} /> : null}
              {child}
            </Fragment>
          ))
        : children}
    </View>
  );
}
