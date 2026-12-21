// F3e 대화 판(날짜 줄, 제안 말풍선, 합의와 끝 줄)과 마지막 조건 카드, 피그마 F3e 2032:83, 2032:178, 2032:272, 주인 진성민
// 글은 모두 hooks/historyView.ts 가 만든다. 상대 제안은 왼쪽(이름 원), 내 제안은 오른쪽.

import { Text, View } from 'react-native';

import { callName } from '@/domain/people';
import { initialOf } from '@/ui/Avatar';
import { CheckMark, CrossMark } from '@/ui/Marks';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import type { FinalCard, HistoryEntry, OfferBubble, TermsRow } from '../hooks/historyView';
import { MARK_ICON, styles } from './HistoryTalk.styles';

export function HistoryTalk({ entries }: { entries: HistoryEntry[] }) {
  return (
    <View style={styles.talk}>
      {entries.map((entry) => {
        if (entry.kind === 'offer') return <Bubble key={entry.key} offer={entry} />;
        if (entry.kind === 'day') {
          return (
            <View key={entry.key} style={styles.divider}>
              <View style={styles.rule} />
              <Text style={styles.day}>{entry.text}</Text>
              <View style={styles.rule} />
            </View>
          );
        }
        const Icon = entry.mark === 'agreed' ? CheckMark : CrossMark;
        return (
          <View key={entry.key} style={styles.divider} accessible accessibilityLabel={[entry.text, entry.time].filter(Boolean).join(', ')}>
            <View style={styles.rule} />
            <View style={styles.markIcon}>
              <Icon size={MARK_ICON} color={colors.muted} />
            </View>
            <Text style={[styles.markText, keepAll]}>{entry.text}</Text>
            {entry.time ? <Text style={styles.meta}>{entry.time}</Text> : null}
            <View style={styles.rule} />
          </View>
        );
      })}
    </View>
  );
}

function Bubble({ offer }: { offer: OfferBubble }) {
  const { mine, withdrawn } = offer;
  return (
    <View style={[styles.turn, mine && styles.turnMine]}>
      {mine ? null : (
        <View style={styles.avatar} aria-hidden>
          <Text style={styles.initial}>{initialOf(callName(offer.who))}</Text>
        </View>
      )}
      <View style={styles.column}>
        <View
          style={[styles.head, mine && styles.headMine]}
          accessible
          accessibilityLabel={[offer.who, offer.title, offer.time].filter(Boolean).join(', ')}
        >
          <Text style={styles.title}>{offer.title}</Text>
          <Text style={[styles.meta, styles.who, mine && styles.whoMine]} numberOfLines={1}>
            {offer.who}
          </Text>
          {offer.time ? <Text style={styles.meta}>{offer.time}</Text> : null}
        </View>
        <View style={[styles.bubble, mine && styles.bubbleMine]}>
          {withdrawn ? (
            <View style={styles.withdrawn} accessible accessibilityLabel={`${withdrawn.summary}, ${withdrawn.note}`}>
              <Text style={[styles.withdrawnSummary, keepAll]}>{withdrawn.summary}</Text>
              <Text style={[styles.withdrawnNote, keepAll]} {...hangulWord}>
                {withdrawn.note}
              </Text>
            </View>
          ) : (
            offer.rows.map((row, i) => <Row key={row.label} row={row} mine={mine} first={i === 0} />)
          )}
          {!withdrawn && offer.message ? (
            <View style={styles.message} accessible accessibilityLabel={`보낸 말, ${offer.message}`}>
              <Text style={styles.messageLabel}>보낸 말</Text>
              <Text style={[styles.messageText, keepAll]} {...hangulWord}>
                {offer.message}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Row({ row, mine, first }: { row: TermsRow; mine: boolean; first: boolean }) {
  const last = row.lines.length - 1;
  const value = row.lines.join(', ');
  return (
    <View
      style={[styles.row, !first && styles.rowLine]}
      accessible
      accessibilityLabel={row.before ? `${row.label}, 이전 ${row.before}, 바뀜 ${value}` : `${row.label}, ${value}`}
    >
      <View style={[styles.labelCell, mine && styles.labelCellMine]}>
        <Text style={styles.label}>{row.label}</Text>
      </View>
      <View style={styles.valueCell}>
        {row.before ? <Text style={[styles.before, keepAll]}>{row.before}</Text> : null}
        {row.lines.map((line, i) => (
          <View key={`${i}-${line}`} style={styles.valueLine}>
            <Text style={[styles.value, keepAll]}>{line}</Text>
            {row.before && i === last ? <Text style={styles.changed}>바뀜</Text> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

export function FinalTermsCard({ card }: { card: FinalCard }) {
  return (
    <View style={styles.final}>
      <View style={styles.finalHead}>
        <View style={styles.finalTitleRow}>
          <Text style={styles.finalTitle} accessibilityRole="header">
            {card.title}
          </Text>
          {card.by ? <Text style={styles.meta}>{card.by}</Text> : null}
          {card.tag ? <Text style={styles.finalTag}>{card.tag}</Text> : null}
        </View>
        <View style={styles.finalAmountRow}>
          <Text style={styles.finalAmount}>{card.amount}</Text>
          <Text style={styles.finalSummary}>{card.summary}</Text>
        </View>
      </View>
      {card.lines.map((line) => (
        <View key={line.name} style={[styles.row, styles.rowLine]} accessible accessibilityLabel={`${line.name}, ${line.date}, ${line.amount}`}>
          <View style={[styles.labelCell, styles.labelCellMine, styles.finalLabelCell]}>
            <Text style={styles.label}>{line.name}</Text>
          </View>
          <View style={[styles.valueCell, styles.finalValueCell]}>
            <Text style={styles.value}>{line.date}</Text>
            <Text style={styles.value}>{line.amount}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
