// 7j 약속 카드(사람, 남은 횟수, 제목, 회차 줄기)와 그 아래 「도윤님께 보낼 말」 줄, 주인 탁유진(17번)

import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { peerCall } from '@/domain/contractDetail';
import { changesLeftText } from '@/domain/helper';
import { messageNote, planRows, planTitle, type PlanRow } from '@/domain/helperBundle';
import type { AssistantDraftItem, ChangeLimits } from '@/types';
import { InfoPill } from '@/ui/InfoPill';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';
import { colors, spacing } from '@/ui/theme';

import { PersonTag, RailDot } from '../../shared/parts/BundleParts';
import { styles } from './PlanCard.styles';

type CardProps = {
  item: AssistantDraftItem;
  name: string;
  /** 그 약속의 남은 변경 횟수(약속 상세). 못 읽었으면 null, 알약을 그리지 않는다 */
  limits: ChangeLimits | null;
};

export function PlanCard({ item, name, limits }: CardProps) {
  const rows = planRows(item);
  const left = limits ? Math.max(0, limits.changesMax - limits.changesUsed) : null;
  const title = planTitle(item);
  const why = item.checked ? '' : item.why.trim();
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <PersonTag name={name} raised />
        {item.checked ? null : (
          <View style={styles.unpicked}>
            <Text style={styles.unpickedText}>체크 안 한 약속</Text>
          </View>
        )}
        {left === null ? null : (
          <View style={styles.left}>
            <InfoPill text={changesLeftText(left)} strong={`${left}번`} />
          </View>
        )}
      </View>
      <Text style={[styles.title, keepAll]} accessibilityRole="header" accessibilityLabel={title} {...hangulWord}>
        {keepUnits(title)}
      </Text>
      {why ? (
        <Text style={[styles.why, keepAll]} accessibilityLabel={why} {...hangulWord}>
          {keepUnits(why)}
        </Text>
      ) : null}
      <View style={styles.rail}>
        {rows.map((row, index) => (
          <RailRow key={row.key} row={row} above={index > 0} below={rows[index + 1]?.kind ?? null} />
        ))}
      </View>
    </View>
  );
}

/** 안 바뀐 회차로 가는 줄은 흐리다 */
const stemTo = (kind: PlanRow['kind']) => (kind === 'same' ? 'quiet' : 'strong');

/** 회차 한 줄 */
function RailRow({ row, above, below }: { row: PlanRow; above: boolean; below: PlanRow['kind'] | null }) {
  const same = row.kind === 'same';
  const label = [row.name, row.date, row.kind === 'new' ? '새 날짜' : null, row.amount, same ? '그대로' : null].filter(Boolean).join(', ');
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      <RailDot hollow={same} above={above ? stemTo(row.kind) : null} below={below && stemTo(below)} gap={spacing.s} />
      <View style={styles.dates}>
        {row.kind === 'new' ? (
          <>
            <View style={styles.newDate}>
              <Text style={styles.newDateText}>{keepUnits(row.date)}</Text>
            </View>
            <Text style={styles.newLabel}>새 날짜</Text>
          </>
        ) : (
          <Text style={[styles.date, same && styles.faint]}>{keepUnits(row.date)}</Text>
        )}
      </View>
      <Text style={same ? styles.sameAmount : styles.amount}>{keepUnits(same ? `${row.amount} 그대로` : row.amount)}</Text>
    </View>
  );
}

type MessageProps = { name: string; original: string; message: string; onPress: () => void; disabled: boolean };

/** 「도윤님께 보낼 말 ›」. 누르면 보낼 말 시트(s2) */
export function MessageRow({ name, original, message, onPress, disabled }: MessageProps) {
  const title = `${peerCall(name)}께 보낼 말`;
  const note = messageNote(original, message);
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.message, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`${title}, ${note}`} accessibilityState={{ disabled }}>
      <View style={styles.messageIcon} aria-hidden>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d="M12 4.5c-4.7 0-8.5 3-8.5 6.8 0 2.2 1.3 4.2 3.3 5.4l-.6 3 3.4-1.8c.8.1 1.6.2 2.4.2 4.7 0 8.5-3 8.5-6.8s-3.8-6.8-8.5-6.8z" fill={colors.surface} />
        </Svg>
      </View>
      <View style={styles.messageTexts}>
        <Text style={[styles.messageTitle, keepAll]} {...hangulWord}>
          {title}
        </Text>
        <Text style={[styles.messageNote, keepAll]} {...hangulWord}>
          {note}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}
