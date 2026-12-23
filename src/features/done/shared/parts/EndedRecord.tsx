// 취소된 약속(F9e s2), 협상 종료(F9e b2)의 큰 안내 줄과 기록 타일, 주인 탁유진(13번)
// 피그마 12.20 F9e 2370:472 「서명한 뒤 돈을 보내기 전에⏎취소됐어요」 + 「돈이 오가지 않아 갚을 돈이 없어요」, 2370:805 「서명 전에 끝난 약속이라⏎원문은 30일 뒤 지웠어요」,
// 기록 타일 2370:475(상대, 약속 금액, 취소된 날, 상태), 2370:807(… 끝난 날 …). 글과 값은 domain/closed(endedBand, endedRecord)가 정한다.

import { Fragment, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import type { ClosedPill } from '@/domain/closed';
import { callName } from '@/domain/people';
import { initialOf } from '@/ui/Avatar';
import { DashedLine } from '@/ui/DashedLine';

import { styles } from './EndedRecord.styles';

/** 큰 안내 파인 줄 */
export function EndedBand({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={styles.band} accessible accessibilityLabel={[title.replace(/\n/g, ' '), sub].filter(Boolean).join(', ')}>
      <Text style={styles.bandTitle}>{title}</Text>
      {sub ? <Text style={styles.bandSub}>{sub}</Text> : null}
    </View>
  );
}

type Props = {
  peerName: string | null;
  peerLoginId: string | null;
  /** 약속 금액. 서버가 주지 않으면 null(「약속 금액」 줄을 그리지 않음) */
  amount: string | null;
  dateLabel: string;
  date: string;
  pill: ClosedPill;
};

export function EndedRecordTile({ peerName, peerLoginId, amount, dateLabel, date, pill }: Props) {
  const rows: ({ label: string; value: ReactNode; read: string } | null)[] = [
    {
      label: '상대',
      read: [peerName, peerLoginId].filter(Boolean).join(' '),
      value: (
        <View style={styles.peer}>
          {peerName ? (
            <View style={styles.face}>
              <Text style={styles.faceText}>{initialOf(callName(peerName))}</Text>
            </View>
          ) : null}
          <Text style={styles.value}>{peerName ?? ''}</Text>
          {peerLoginId ? (
            <Text style={styles.loginId} numberOfLines={1}>
              {peerLoginId}
            </Text>
          ) : null}
        </View>
      ),
    },
    amount === null ? null : { label: '약속 금액', read: amount, value: <Text style={styles.value}>{amount}</Text> },
    { label: dateLabel, read: date, value: <Text style={styles.value}>{date}</Text> },
    {
      label: '상태',
      read: pill.text,
      value: (
        <View style={[styles.pill, pill.tone === 'done' ? styles.pillDone : styles.pillQuiet]}>
          <Text style={[styles.pillText, pill.tone === 'done' ? styles.pillTextDone : styles.pillTextQuiet]}>{pill.text}</Text>
        </View>
      ),
    },
  ];
  return (
    <View style={styles.tile}>
      {rows.filter((row) => row !== null).map((row, index) => (
        <Fragment key={row.label}>
          {index > 0 ? <DashedLine /> : null}
          <View style={styles.row} accessible accessibilityLabel={`${row.label} ${row.read}`}>
            <Text style={styles.label}>{row.label}</Text>
            {row.value}
          </View>
        </Fragment>
      ))}
    </View>
  );
}
