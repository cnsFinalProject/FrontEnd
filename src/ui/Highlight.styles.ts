// Highlight(형광 밑줄) 모양, 12.15 결 mark(글자 아래 52%~92% #FFE07A, 글자 Bold 남색), 주인 진성민

import { Platform, StyleSheet } from 'react-native';

import { colors, fonts, highlightMark } from './theme';

export const styles = StyleSheet.create({
  mark: {
    fontFamily: fonts.bold,
    color: colors.ink,
    // 웹은 글자 아래쪽만 칠한다. 앱(RN Text)은 글자 안 backgroundImage 를 못 그려 글자 상자 전체를 칠한다
    ...Platform.select({
      web: { backgroundImage: highlightMark },
      default: { backgroundColor: colors.highlight },
    }),
  },
});
