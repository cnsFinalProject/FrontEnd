// 「아이디 찾기 | 비밀번호 재설정」 글자 줄, 주인 탁유진
// 피그마 1208 F1g 새 판 1649:497~501(F1a 새 판 1648:46~54 도 같은 모양, F1a 는 「회원가입」이 하나 더 붙음).
// 로그인 화면 두 곳(F1a, F1g)이 같이 쓰므로 auth 안 조각으로 둔다. 둘 다 F1h 계정 찾기로 간다.
// 공통 부품 Button(text)은 밑줄 16 Bold 라 피그마(밑줄 없음, 14 Regular, 가운데 세로선)와 달라 쓰지 않는다.

import { Fragment } from 'react';
import { Pressable, Text, View } from 'react-native';

import { hitSlop, styles } from './AccountHelpLinks.styles';

export type AccountHelpLink = {
  label: string;
  onPress: () => void;
  /** 진한 글자(F1a 「회원가입」 14 Bold #4E5738) */
  strong?: boolean;
};

type Props = {
  links: AccountHelpLink[];
};

export function AccountHelpLinks({ links }: Props) {
  return (
    <View style={styles.root}>
      {links.map((link, index) => (
        <Fragment key={link.label}>
          {index > 0 ? <View style={styles.divider} /> : null}
          <Pressable
            onPress={link.onPress}
            accessibilityRole="link"
            accessibilityLabel={link.label}
            hitSlop={hitSlop}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          >
            <Text style={[styles.label, link.strong && styles.strong]}>{link.label}</Text>
          </Pressable>
        </Fragment>
      ))}
    </View>
  );
}
