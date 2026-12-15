// 한국어 줄바꿈: 낱말 중간에서 끊지 않기, 주인 진성민
// 웹은 CSS word-break: keep-all, iOS 는 Text 의 lineBreakStrategyIOS 'hangul-word'.
// 안드로이드는 RN 이 낱말 단위 한국어 줄바꿈을 주지 않아, 끊기면 안 되는 글은 화면에서 줄을 나눠 쓴다.

import { Platform, type TextProps, type TextStyle } from 'react-native';

/** 웹에서만 들어가는 스타일. RN 타입에는 wordBreak 가 없어 바꿔 넣는다 */
export const keepAll: TextStyle = Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as unknown as TextStyle) : {};

/** <Text {...hangulWord}> 로 쓴다 */
export const hangulWord: Pick<TextProps, 'lineBreakStrategyIOS'> = { lineBreakStrategyIOS: 'hangul-word' };
