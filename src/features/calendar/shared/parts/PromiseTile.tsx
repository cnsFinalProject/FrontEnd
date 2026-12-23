// 고른 날의 약속 한 건: 이름 알약, 「3회차 3만원 받을 날」, 밀린 회차 덧줄(피그마 F5f 2301:194, 2301:297). 누르면 약속 상세, 주인 탁유진
// 면과 한 줄 글은 방향 색: 받을 약속 파랑, 갚을 약속 살구(12.23 결정. 피그마는 흰 타일).

import { Pressable, Text, View } from 'react-native';

import { DIRECTION_ROLE, itemLine, overdueNote } from '@/domain/calendar';
import { callName } from '@/domain/people';
import type { CalendarItem } from '@/types';
import { Avatar } from '@/ui/Avatar';
import { DashedLine } from '@/ui/DashedLine';
import { roleColors } from '@/ui/roleColors';
import { hangulWord } from '@/ui/textWrap';
import { colors, linearGradient } from '@/ui/theme';

import { CalendarArrow } from './CalendarArrow';
import { styles } from './PromiseTile.styles';

type Props = {
  item: CalendarItem;
  /** 회차가 하나뿐인 약속이면 회차 이름을 뺀다 */
  oneShot: boolean;
  onPress: () => void;
};

export function PromiseTile({ item, oneShot, onPress }: Props) {
  const line = itemLine(item, oneShot);
  const note = overdueNote(item);
  const tone = roleColors[DIRECTION_ROLE[item.direction]];
  const face = { backgroundColor: tone.tile[1], backgroundImage: linearGradient(tone.tile), boxShadow: tone.shadow };
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.root, face, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={[item.peerName, line, note?.label].filter(Boolean).join(', ')}
      accessibilityHint="약속 상세로 가요"
    >
      <View style={styles.head}>
        <View style={styles.namePill}>
          <Avatar name={callName(item.peerName)} size="md" />
          <Text style={styles.name} numberOfLines={1}>
            {item.peerName}
          </Text>
        </View>
        <CalendarArrow to="right" color={colors.chevronSoft} />
      </View>
      <Text style={[styles.line, { color: tone.text }]} {...hangulWord}>
        {line}
      </Text>
      {note ? (
        <>
          <View style={styles.divider}>
            <DashedLine />
          </View>
          <View style={styles.note}>
            {note.lines.map(({ key, date, rest }) => (
              <Text key={key} style={styles.noteText} {...hangulWord}>
                <Text style={styles.noteDate}>{date}</Text>
                {rest}
              </Text>
            ))}
            <Text style={styles.noteText}>{note.tail}</Text>
          </View>
        </>
      ) : null}
    </Pressable>
  );
}
