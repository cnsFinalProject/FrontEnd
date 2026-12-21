// 협상 판 안 흰 타일 조각들, F3a, F3b 가 같이 쓴다(F3e 는 대화 모양이라 HistoryTalk 를 씀). 피그마 1208 프론트 F3a 1258:3078, F3b 1258:3497, 주인 진성민
// 남은 시간, 협상 횟수(남은 역제안), 상대가 보낸 말, 값 줄(빌릴 돈, 갚을 기한), 바뀐 값 줄(이전 값 줄 긋기 → 새 값), 회차별 금액 목록, 보낸 제안 요약.
// 글은 화면이 서버 값으로 만들어 넘긴다. 금액은 moneyText(「30만 원」), 날짜는 negotiateText.ts.

import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { moneyText } from '@/domain/money';
import { formatTimeOfDay } from '@/domain/remaining';
import type { Offer } from '@/types';

import { dayText, hourMinuteLeft, offeredOn, shortDay } from '../hooks/negotiateText';
import type { LineBefore } from '../hooks/termsDiff';
import { styles } from './OfferTiles.styles';

/** 남은 시간 「23:58 / 보냄 18:31」. 기한이 없거나 읽을 수 없으면 그리지 않는다(prep 3-1 #4) */
export function TimeLeftTile({ deadline, sentAt, now }: { deadline: string | null | undefined; sentAt?: string | null; now: number }) {
  const end = deadline ? Date.parse(deadline) : NaN;
  if (Number.isNaN(end)) return null;
  const left = hourMinuteLeft(end - now);
  const sent = formatTimeOfDay(sentAt);
  return (
    <View style={styles.tile} accessible accessibilityLabel={`남은 시간 ${left}${sent ? `, 보냄 ${sent}` : ''}`}>
      <View style={styles.row}>
        <Text style={styles.label}>남은 시간</Text>
        <View style={styles.rightCol}>
          <Text style={styles.big}>{left}</Text>
          {sent ? <Text style={styles.meta}>{`보냄 ${sent}`}</Text> : null}
        </View>
      </View>
    </View>
  );
}

/**
 * 협상 횟수: 서버 counterRemaining 을 그대로 「N번 남음」(사용자 12.17 결정 1, 피그마 12.16 F3f 「3번 남음」).
 * 피그마 F3a, F3b 의 「1 / 5」는 쓰지 않는다. 값이 없으면(null) 그리지 않는다(MISSING.md M6)
 */
export function CounterTile({ remaining }: { remaining: number | null | undefined }) {
  if (typeof remaining !== 'number') return null;
  return (
    <View style={styles.tile} accessible accessibilityLabel={`협상 횟수, 역제안 ${remaining}번 남음, 두 분 합쳐 5번까지`}>
      <View style={styles.row}>
        <View style={styles.leftCol}>
          <Text style={styles.label}>협상 횟수</Text>
          <Text style={styles.sub}>역제안은 두 분 합쳐 5번까지</Text>
        </View>
        <Text style={[styles.big, remaining === 0 && styles.bigWarn]}>{`${remaining}번 남음`}</Text>
      </View>
    </View>
  );
}

/** 「도윤님이 보낸 말 / 3월 말까지 갚아 주면 좋겠어요 / 18:34」. 말이 없으면 타일을 숨긴다(피그마 메모) */
export function MessageTile({ peerCall, message, at }: { peerCall: string; message: string | null | undefined; at?: string | null }) {
  const text = message?.trim();
  if (!text) return null;
  const time = formatTimeOfDay(at);
  return (
    <View style={styles.tile}>
      <Text style={styles.label}>{`${peerCall}님이 보낸 말`}</Text>
      <Text style={styles.message}>{text}</Text>
      {time ? <Text style={styles.time}>{time}</Text> : null}
    </View>
  );
}

type ValueRowProps = {
  label: string;
  value: string;
  sub?: string;
  /** 누르면 고치기(「›」) */
  onPress?: () => void;
  /** 바뀐 칸(노랑 칸, 피그마 F3a s4 「3월 31일에서 바꿈」) */
  changed?: boolean;
  /** 값이 비었을 때 흐린 글 */
  empty?: boolean;
  disabled?: boolean;
  right?: ReactNode;
};

/** 값 줄: 「빌릴 돈 / 30만 원 / 삼십만 원 ›」 */
export function ValueRow({ label, value, sub, onPress, changed, empty, disabled, right }: ValueRowProps) {
  const body = (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.rightCol}>
        <Text style={[styles.big, empty && styles.bigEmpty]}>{value}</Text>
        {sub ? <Text style={[styles.meta, changed && styles.metaChanged]}>{sub}</Text> : null}
      </View>
      {onPress ? <Text style={styles.chevron}>›</Text> : null}
      {right}
    </View>
  );
  if (!onPress) return <View style={[styles.tile, changed && styles.tileChanged]}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.tile, changed && styles.tileChanged, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={[label, value, sub].filter(Boolean).join(', ')}
      accessibilityHint="눌러서 고쳐요"
    >
      {body}
    </Pressable>
  );
}

/** 줄 그은 이전 값과 화살표 */
function Before({ text }: { text: string }) {
  return (
    <>
      <Text style={styles.before}>{text}</Text>
      <Text style={styles.arrow}>→</Text>
    </>
  );
}

/** 바뀐 값 줄: 「갚을 기한 / 4월 30일(줄 그음) → 3월 31일」(피그마 F3a s3, F3b s3, s4) */
export function ChangedRow({ label, before, after }: { label: string; before: string; after: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}, ${before}에서 ${after}로 바뀜`}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.changedLine}>
        <Before text={before} />
        <Text style={[styles.big, styles.after]}>{after}</Text>
      </View>
    </View>
  );
}

/** 회차 줄 「1회차 2/28 10만 원」. before 에 있는 회차는 이전 값에 줄을 긋고 → 새 값(ChangedRow 와 같은 모양) */
function Lines({ offer, before }: { offer: Offer; before?: ReadonlyMap<number, LineBefore> }) {
  const base = offeredOn(offer);
  return (
    <>
      {offer.terms.installments.map((item) => {
        const old = before?.get(item.seq);
        const oldDate = old?.dueDate ? shortDay(old.dueDate, base) : null;
        const oldAmount = old?.amount !== undefined ? moneyText(old.amount) : null;
        return (
        <View
          key={item.seq}
          style={styles.line}
          accessible
          accessibilityLabel={[
            `${item.seq}회차`,
            dayText(item.dueDate, base),
            old?.dueDate ? `이전 ${dayText(old.dueDate, base)}` : null,
            moneyText(item.amount),
            oldAmount ? `이전 ${oldAmount}` : null,
          ]
            .filter(Boolean)
            .join(', ')}
        >
          <Text style={styles.lineName}>{`${item.seq}회차`}</Text>
          {oldDate ? <Before text={oldDate} /> : null}
          <Text style={styles.lineDate}>{shortDay(item.dueDate, base)}</Text>
          {oldAmount ? <Before text={oldAmount} /> : null}
          <Text style={styles.lineAmount}>{moneyText(item.amount)}</Text>
        </View>
        );
      })}
    </>
  );
}

/** 회차별 금액 타일. right = 머리 오른쪽(F3b s1 「3회」) */
export function InstallmentRows({ offer, right, before }: { offer: Offer; right?: string; before?: ReadonlyMap<number, LineBefore> }) {
  return (
    <View style={styles.tile}>
      <View style={styles.row}>
        <Text style={styles.label}>회차별 금액</Text>
        {right ? <Text style={styles.headRight}>{right}</Text> : null}
      </View>
      <Lines offer={offer} before={before} />
    </View>
  );
}

/** 보낸 제안 요약 「보낸 1차 제안 / 30만 원 / 4월 30일까지」 + 회차 줄(피그마 F3a s2, s5) */
export function SentTermsTile({ label, offer, before }: { label: string; offer: Offer; before?: ReadonlyMap<number, LineBefore> }) {
  const { terms } = offer;
  return (
    <View style={styles.tile}>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.rightCol}>
          <Text style={styles.big}>{moneyText(terms.amount)}</Text>
          <Text style={styles.meta}>{`${dayText(terms.dueDate, offeredOn(offer))}까지`}</Text>
        </View>
      </View>
      <Lines offer={offer} before={before} />
    </View>
  );
}
