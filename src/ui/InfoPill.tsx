// 정보 알약: 남은 횟수 같은 정보 한 줄. 예: 「변경 3번 남음」(F7a, F7b). 흰 테두리 알약 = 정보(현재_F7a.md E절), 주인 진성민
// strong 으로 준 낱말(「3번」)만 굵은 숫자로. 문서의 ChangeQuota 짧은 표시는 이 부품으로 그린다.

import { Text, View } from 'react-native';

import { styles } from './InfoPill.styles';

type Props = {
  /** 전체 글. 예: 「변경 3번 남음」 */
  text: string;
  /** text 안에서 굵게 보일 부분. 예: 「3번」 */
  strong?: string;
};

/** text 를 strong 앞, strong, 뒤로 나눈다. strong 이 없거나 안 들어 있으면 [text] */
export function splitStrong(text: string, strong?: string): [string] | [string, string, string] {
  if (!strong) return [text];
  const at = text.indexOf(strong);
  if (at < 0) return [text];
  return [text.slice(0, at), strong, text.slice(at + strong.length)];
}

export function InfoPill({ text, strong }: Props) {
  const parts = splitStrong(text, strong);
  return (
    <View style={styles.root} accessible accessibilityLabel={text}>
      <Text style={styles.text}>
        {parts.length === 1 ? (
          parts[0]
        ) : (
          <>
            {parts[0]}
            <Text style={styles.strong}>{parts[1]}</Text>
            {parts[2]}
          </>
        )}
      </Text>
    </View>
  );
}
