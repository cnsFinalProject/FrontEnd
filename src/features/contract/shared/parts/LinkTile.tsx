// 아이콘 원 + 제목 + 설명 두 줄 + 오른쪽 배지(「보기 ›」, 「열기 ›」) 타일: 차용증, 상환 일정 도우미, 주인 탁유진
// 피그마 12.18 F5a 2204:120 「차용증」, 12.19 F5c 2243:2197 「상환 일정 도우미」(제목 옆 「AI 도우미」 표시 #FFF1C2).
// 배지만 누를 수 있다(누르는 자리를 피그마와 같게). 열 곳이 아직 없으면 배지 없이 그린다(F5d b8 새 차용증).
// 문서 번호(code, 「L-20261119-0042-2」, 「R-20270228-0002」)는 한 줄로 두고 칸이 모자라면 글자를 줄인다(FitText).
// 11(CODE_MIN_FONT) 아래로는 줄이지 않고, 11 로도 안 들어가면 하이픈 바로 뒤에서만 두 줄로 나눈다(「R-20270228-」 / 「0002」).
// 제목과 설명 줄은 낱말 중간에서 끊지 않는다(keepAll, hangulWord). 자리가 모자라면 제목 옆 표시가 아래 줄로 내려간다. 390 폭에서는 피그마 그대로 한 줄이다.

import { Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Badge } from '@/ui/Badge';
import { TabIcon } from '@/ui/TabIcons';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { FitText } from './FitText';
import { CODE_MIN_FONT, styles } from './LinkTile.styles';

type Action = {
  action: string;
  onPress: () => void;
  /** 배지 읽기 글. 예: 「차용증 보기」 */
  actionLabel: string;
};

type Props = {
  icon: 'document' | 'calendar';
  title: string;
  /** 제목 옆 노란 표시(「AI 도우미」) */
  mark?: string;
  /** 설명 첫 줄의 문서 번호. 한 줄로 두고 모자라면 글자를 줄인다. 없으면 빼고 그린다 */
  code?: string | null;
  /** 설명 줄(번호 아래). 없는 줄은 빼고 그린다 */
  lines?: readonly (string | null)[];
} & (Action | { [K in keyof Action]?: undefined });

export function LinkTile({ icon, title, mark, code, lines = [], action, onPress, actionLabel }: Props) {
  const text = lines.filter((line): line is string => Boolean(line));
  return (
    <View style={styles.root}>
      <View style={styles.icon}>{icon === 'document' ? <DocumentIcon /> : <TabIcon name="calendar" size={size.icon} color={colors.action} />}</View>
      <View style={styles.texts} accessible accessibilityLabel={[title, mark, code, ...text].filter(Boolean).join(', ')}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, keepAll]} {...hangulWord}>
            {title}
          </Text>
          {mark ? (
            <View style={styles.mark}>
              <Text style={styles.markText}>{mark}</Text>
            </View>
          ) : null}
        </View>
        {code ? (
          <FitText style={styles.line} minFontSize={CODE_MIN_FONT} wrapAfter="-">
            {code}
          </FitText>
        ) : null}
        {text.map((line) => (
          <Text key={line} style={[styles.line, keepAll]} {...hangulWord}>
            {line}
          </Text>
        ))}
      </View>
      {action ? <Badge label={action} onPress={onPress} accessibilityLabel={actionLabel} /> : null}
    </View>
  );
}

/** 문서 그림 16x20, 선 2 올리브, 안 줄 셋(2204:121~125). 끝난 약속 문서 줄(13번 F9c, F9e)도 같이 쓴다 */
export function DocumentIcon() {
  return (
    <View aria-hidden>
      <Svg width={size.icon} height={size.icon} viewBox="0 0 24 24">
        <Rect x="5" y="2" width="14" height="20" rx="3" fill="none" stroke={colors.action} strokeWidth={2} />
        <Path d="M9 8h6M9 12h6M9 16h3" stroke={colors.action} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}
