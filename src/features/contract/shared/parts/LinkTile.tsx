// 아이콘 원 + 제목 + 설명 두 줄 + 오른쪽 배지(「보기 ›」, 「열기 ›」) 타일: 차용증, 상환 일정 도우미, 주인 탁유진
// 피그마 12.18 F5a 2204:120 「차용증」, 12.19 F5c 2243:2197 「상환 일정 도우미」(제목 옆 「AI 추천」 표시 #FFF1C2).
// 배지만 누를 수 있다(누르는 자리를 피그마와 같게).

import { Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Badge } from '@/ui/Badge';
import { TabIcon } from '@/ui/TabIcons';
import { colors, size } from '@/ui/theme';

import { styles } from './LinkTile.styles';

type Props = {
  icon: 'document' | 'calendar';
  title: string;
  /** 제목 옆 노란 표시(「AI 추천」) */
  mark?: string;
  /** 설명 줄. 없는 줄은 빼고 그린다 */
  lines: readonly (string | null)[];
  action: string;
  onPress: () => void;
  /** 배지 읽기 글. 예: 「차용증 보기」 */
  actionLabel: string;
};

export function LinkTile({ icon, title, mark, lines, action, onPress, actionLabel }: Props) {
  const text = lines.filter((line): line is string => Boolean(line));
  return (
    <View style={styles.root}>
      <View style={styles.icon}>{icon === 'document' ? <DocumentIcon /> : <TabIcon name="calendar" size={size.icon} color={colors.action} />}</View>
      <View style={styles.texts} accessible accessibilityLabel={[title, mark, ...text].filter(Boolean).join(', ')}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title}</Text>
          {mark ? (
            <View style={styles.mark}>
              <Text style={styles.markText}>{mark}</Text>
            </View>
          ) : null}
        </View>
        {text.map((line) => (
          <Text key={line} style={styles.line}>
            {line}
          </Text>
        ))}
      </View>
      <Badge label={action} onPress={onPress} accessibilityLabel={actionLabel} />
    </View>
  );
}

/** 문서 그림 16x20, 선 2 올리브, 안 줄 셋(2204:121~125) */
function DocumentIcon() {
  return (
    <View aria-hidden>
      <Svg width={size.icon} height={size.icon} viewBox="0 0 24 24">
        <Rect x="5" y="2" width="14" height="20" rx="3" fill="none" stroke={colors.action} strokeWidth={2} />
        <Path d="M9 8h6M9 12h6M9 16h3" stroke={colors.action} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}
