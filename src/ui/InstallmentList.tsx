// 회차 목록 칸: 회차마다 흰 칸 하나, 나뉜 회차는 칸 안 줄기로(12.15 결 F7a 최종, F7b, F7c), 주인 진성민
// 결 규칙 3절: 작은 칸을 나란히 쓰지 않고 세로 목록. 색은 뜻 하나씩(현재_F7a.md E절):
//   노랑 줄기와 「둘로 나눠요」 = 새로 생기는 일정, 회색 줄기와 「거절된 안」 = 거절된 안, 「냈어요」 = 꼬리표 없는 회색 글자,
//   살구 칸(tone change) = 지금 바꾸려는 회차, keep = 그대로인 회차.
// 글(금액, 날짜)은 화면이 서버 값으로 만들어 넘긴다. API 회차를 칸으로 묶는 것은 src/domain/installmentGroups.ts.

import { Text, View } from 'react-native';

import { Highlight } from './Highlight';
import { styles } from './InstallmentList.styles';

export type ScheduleBadgeTone = 'split' | 'rejected' | 'change';

export type ScheduleLine = {
  key: string;
  /** 「2-1회차」 */
  name: string;
  /** 「2월 28일」. 나뉜 회차는 빈 글이면 그리지 않는다(7k 는 이름 자리에 날짜) */
  date: string;
  /** 바뀌기 전 날짜. 있으면 줄을 긋고 새 날짜를 형광으로(7e 지난 안, 7h 미뤄 준 날짜) */
  oldDate?: string;
  /** 「7만 2천 원」 */
  amount: string;
  /** 낸(받은) 회차면 금액 자리에 이 글을 꼬리표 없는 회색 글자로. 예: 「냈어요」, 「받았어요」 */
  paid?: string;
  /** 그대로인 회차면 금액 자리에 이 글을 진한 회색 글자로(7m). 예: 「그대로예요」 */
  same?: string;
};

export type ScheduleItem = ScheduleLine & {
  /** change = 살구 칸(바꾸려는 회차), keep = 그대로인 회차 */
  tone?: 'default' | 'change' | 'keep';
  /** 이름 옆 배지. 예: {label: '둘로 나눠요', tone: 'split'} */
  badge?: { label: string; tone: ScheduleBadgeTone };
  /** 금액에 줄 긋기(나뉘어 없어지는 금액) */
  strike?: boolean;
  /** 칸 안 줄기로 이어지는 나뉜 회차 */
  children?: ScheduleLine[];
  /**
   * new = 노랑 줄기(새 일정), rejected = 회색 줄기(거절된 안, F7c).
   * rejected 면 칸은 흰색 그대로, 맨 위 회차 이름은 살구 글자(바꾸려던 회차), 나뉜 회차 금액은 줄을 긋는다. 기본 new
   */
  childTone?: 'new' | 'rejected';
};

function Badge({ label, tone }: { label: string; tone: ScheduleBadgeTone }) {
  return (
    <View style={[styles.badge, styles[`badge_${tone}`]]}>
      <Text style={[styles.badgeText, styles[`badgeText_${tone}`]]}>{label}</Text>
    </View>
  );
}

/** 읽기 도구 글. 지운 금액과 거절된 안은 말로 알려 준다 */
function lineLabel(line: ScheduleLine, extra: { struck?: boolean; rejected?: boolean } = {}): string {
  const money = line.paid ?? line.same ?? (extra.struck ? `${line.amount}, 지운 금액` : line.amount);
  return [line.name, line.oldDate ? `${line.oldDate}에서 ${line.date}로` : line.date, money, extra.rejected ? '거절된 안' : undefined].filter(Boolean).join(', ');
}

function DateLine({ line, faded }: { line: ScheduleLine; faded: boolean }) {
  return (
    <Text style={[styles.date, faded && styles.paidText]}>
      {line.oldDate ? (
        <>
          <Text style={styles.oldDate}>{line.oldDate}</Text> <Highlight>{line.date}</Highlight>
        </>
      ) : (
        line.date
      )}
    </Text>
  );
}

type Props = {
  items: readonly ScheduleItem[];
  /** 'change' = 받은 변경 요청(7m): 회차 이름 15, 지운 금액 14. 기본은 이름 15.5, 지운 금액 15 */
  look?: 'default' | 'change';
};

export function InstallmentList({ items, look = 'default' }: Props) {
  const small = look === 'change';
  return (
    <View style={styles.list}>
      {items.map((item) => {
        const kids = item.children ?? [];
        const rejected = item.childTone === 'rejected';
        const changeName = item.tone === 'change' || rejected;
        return (
          <View key={item.key} style={[styles.tile, item.tone === 'change' && styles.tileChange, item.tone === 'keep' && styles.tileKeep]}>
            <View
              style={[styles.row, kids.length > 0 && styles.rowHasKids]}
              accessible
              accessibilityLabel={[lineLabel(item, { struck: item.strike }), item.badge?.label].filter(Boolean).join(', ')}
            >
              <View style={styles.left}>
                <View style={styles.nameCol}>
                  <Text style={[styles.name, small && styles.nameSmall, changeName && styles.nameChange, item.paid ? styles.paidText : null]}>{item.name}</Text>
                  <DateLine line={item} faded={Boolean(item.paid)} />
                </View>
                {item.badge ? <Badge label={item.badge.label} tone={item.badge.tone} /> : null}
              </View>
              {item.paid ? (
                <Text style={styles.paidLabel}>{item.paid}</Text>
              ) : item.same ? (
                <Text style={styles.sameLabel}>{item.same}</Text>
              ) : (
                <Text style={item.strike ? [styles.strike, small && styles.strikeSmall] : styles.amount}>{item.amount}</Text>
              )}
            </View>
            {kids.map((kid, index) => (
              <View key={kid.key} style={styles.kid} accessible accessibilityLabel={lineLabel(kid, { struck: rejected, rejected })}>
                <View style={[styles.stem, rejected && styles.stemRejected]} />
                {index < kids.length - 1 ? <View style={[styles.stemDown, rejected && styles.stemRejected]} /> : null}
                <View style={styles.kidLeft}>
                  <Text style={[styles.kidName, rejected && styles.kidNameRejected]}>{kid.name}</Text>
                  {kid.date ? <DateLine line={kid} faded={rejected} /> : null}
                </View>
                {kid.paid ? (
                  <Text style={styles.paidLabel}>{kid.paid}</Text>
                ) : (
                  <Text style={rejected ? styles.kidAmountRejected : styles.kidAmount}>{kid.amount}</Text>
                )}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}
