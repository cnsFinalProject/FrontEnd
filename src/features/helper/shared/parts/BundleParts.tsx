// 7j, 7k, 7l, 7m 과 묶음 서명이 같이 쓰는 작은 조각: 이름 원과 사람 알약, 답 상태 칩, 회차 줄기와 회차 칸, 판 아래 버튼 자리. 주인 탁유진(17번)
// 글과 상태는 domain/helperBundle 이 정하고 여기서는 그리기만 한다.

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { callName } from '@/domain/people';
import type { AnswerPill, SwapView } from '@/domain/helperBundle';
import { initialOf } from '@/ui/Avatar';
import { InstallmentList } from '@/ui/InstallmentList';
import { CheckMark, CrossMark } from '@/ui/Marks';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { styles } from './BundleParts.styles';

const CIRCLE = {
  xs: { box: styles.circleXs, text: styles.initialXs },
  sm: { box: styles.circleSm, text: styles.initialSm },
  md: { box: styles.circleMd, text: styles.initialMd },
  lg: { box: styles.circleLg, text: styles.initialLg },
} as const;

/** 이름 원: 부름말 첫 글자(「박도윤」 → 「도」). xs 24, sm 30, md 32, lg 40 */
export function NameCircle({ name, size }: { name: string; size: keyof typeof CIRCLE }) {
  return (
    <View style={[styles.circle, CIRCLE[size].box]} aria-hidden>
      <Text style={[styles.initial, CIRCLE[size].text]}>{initialOf(callName(name))}</Text>
    </View>
  );
}

/** 사람 알약. 7j 는 40(raised), 7k 와 7l 은 38 */
export function PersonTag({ name, raised = false }: { name: string; raised?: boolean }) {
  return (
    <View style={[styles.tag, raised && styles.tagRaised]} accessible accessibilityLabel={name}>
      <NameCircle name={name} size={raised ? 'md' : 'sm'} />
      <Text style={[styles.tagName, raised && styles.tagNameRaised, keepAll]} {...hangulWord}>
        {name}
      </Text>
    </View>
  );
}

const CHIP = {
  wait: { box: styles.chipWait, text: styles.chipWaitText },
  ok: { box: styles.chipOk, text: styles.chipOkText },
  no: { box: styles.chipNo, text: styles.chipNoText },
  quiet: { box: styles.chipQuiet, text: styles.chipQuietText },
} as const;

/** 답 상태 칩 30. 수락은 ✓, 거절은 ✕ 가 앞에 붙는다 */
export function AnswerChip({ text, tone }: AnswerPill) {
  const look = CHIP[tone];
  return (
    <View style={[styles.chip, look.box]} accessible accessibilityLabel={text}>
      {tone === 'ok' ? <CheckMark size={14} color={colors.answerOkText} /> : null}
      {tone === 'no' ? <CrossMark size={14} color={colors.answerNoText} /> : null}
      <Text style={[styles.chipText, look.text, keepAll]} {...hangulWord}>
        {text}
      </Text>
    </View>
  );
}

type Stem = 'strong' | 'quiet' | null;

/** 회차 줄 왼쪽의 점과 줄기(7j 약속 카드, 7l). hollow 빈 점. above, below 는 이웃 회차로 가는 줄: strong 올리브, quiet 흐리게, 없으면 null */
export function RailDot({ hollow, above, below, gap }: { hollow: boolean; above: Stem; below: Stem; /** 글까지 더 띄우는 폭 */ gap: number }) {
  return (
    <View style={[styles.rail, { marginRight: gap }]}>
      {above ? <View style={[styles.stem, styles.stemAbove, above === 'strong' && styles.stemStrong]} /> : null}
      {below ? <View style={[styles.stem, styles.stemBelow, below === 'strong' && styles.stemStrong]} /> : null}
      <View style={[styles.dot, hollow && styles.dotHollow]} />
    </View>
  );
}

/** 회차 칸: 원래 회차 금액에 줄을 긋고, 새 일정을 노랑 줄기로 잇는다. 아직 못 읽었으면(null) 불러오는 중 */
export function SwapList({ views }: { views: readonly SwapView[] | null }) {
  if (views === null) return <Text style={styles.unread}>불러오는 중이에요</Text>;
  return (
    <InstallmentList
      items={views.map(({ key, name, date, amount, rows }) => ({
        key,
        name,
        date,
        amount,
        strike: true,
        children: rows.map((row) => ({ key: row.key, name: row.date, date: '', amount: row.amount })),
      }))}
    />
  );
}

/** 판 아래 가운데 안내 */
export function BundleNote({ text }: { text: string }) {
  return (
    <Text style={[styles.note, keepAll]} {...hangulWord}>
      {text}
    </Text>
  );
}

/** 판 아래 버튼 자리(좌우 20). reason 은 버튼이 흐린 까닭 한 줄(F5d 아래 버튼 묶음, 약속 상세 F5a 와 같은 글 모양) */
export function BundleButtons({ reason, children }: { reason?: string | null; children: ReactNode }) {
  return (
    <View style={styles.buttons}>
      {reason ? (
        <Text style={[styles.reason, keepAll]} {...hangulWord}>
          {reason}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
