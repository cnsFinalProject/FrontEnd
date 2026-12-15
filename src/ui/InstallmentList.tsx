// 회차 목록 칸: 회차마다 흰 칸 하나, 나뉜 회차는 칸 안 줄기로(12.15 결 F7a 최종, F7b, F7c), 주인 진성민
// 결 규칙 3절: 작은 칸을 나란히 쓰지 않고 세로 목록. 색은 뜻 하나씩(현재_F7a.md E절):
//   노랑 줄기와 「둘로 나눠요」 = 새로 생기는 일정, 회색 줄기와 「거절된 안」 = 거절된 안, 연두 「냈어요」 = 끝남,
//   살구 칸(tone change) = 지금 바꾸려는 회차, keep = 그대로인 회차.
// 글(금액, 날짜)은 화면이 서버 값으로 만들어 넘긴다. API 회차를 칸으로 묶는 것은 src/domain/installmentGroups.ts.

import { Text, View } from 'react-native';

import { styles } from './InstallmentList.styles';

export type ScheduleBadgeTone = 'split' | 'done' | 'rejected' | 'change';

export type ScheduleLine = {
  key: string;
  /** 「2-1회차」 */
  name: string;
  /** 「2월 28일」 */
  date: string;
  /** 「7만 2천 원」 */
  amount: string;
  /** 낸(받은) 회차면 금액 자리에 이 글로 연두 배지. 예: 「냈어요」, 「받았어요」 */
  paid?: string;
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
  /** new = 노랑 줄기(새 일정), rejected = 회색 줄기(거절된 안). 기본 new */
  childTone?: 'new' | 'rejected';
};

function Badge({ label, tone }: { label: string; tone: ScheduleBadgeTone }) {
  return (
    <View style={[styles.badge, styles[`badge_${tone}`]]}>
      <Text style={[styles.badgeText, styles[`badgeText_${tone}`]]}>{label}</Text>
    </View>
  );
}

function lineLabel(line: ScheduleLine): string {
  return [line.name, line.date, line.paid ?? line.amount].join(', ');
}

export function InstallmentList({ items }: { items: readonly ScheduleItem[] }) {
  return (
    <View style={styles.list}>
      {items.map((item) => {
        const kids = item.children ?? [];
        const rejected = item.childTone === 'rejected';
        return (
          <View key={item.key} style={[styles.tile, item.tone === 'change' && styles.tileChange, item.tone === 'keep' && styles.tileKeep]}>
            <View
              style={[styles.row, kids.length > 0 && styles.rowHasKids]}
              accessible
              accessibilityLabel={[lineLabel(item), item.badge?.label].filter(Boolean).join(', ')}
            >
              <View style={styles.left}>
                <View style={styles.nameLine}>
                  <Text style={[styles.name, item.tone === 'change' && styles.nameChange, item.paid ? styles.paidText : null]}>{item.name}</Text>
                  {item.badge ? <Badge label={item.badge.label} tone={item.badge.tone} /> : null}
                </View>
                <Text style={[styles.date, item.paid ? styles.paidText : null]}>{item.date}</Text>
              </View>
              {item.paid ? (
                <Badge label={item.paid} tone="done" />
              ) : (
                <Text style={item.strike ? styles.strike : styles.amount}>{item.amount}</Text>
              )}
            </View>
            {kids.map((kid, index) => (
              <View key={kid.key} style={styles.kid} accessible accessibilityLabel={lineLabel(kid)}>
                <View style={[styles.stem, rejected && styles.stemRejected]} />
                {index < kids.length - 1 ? <View style={[styles.stemDown, rejected && styles.stemRejected]} /> : null}
                <View style={styles.left}>
                  <Text style={[styles.kidName, rejected && styles.kidNameRejected]}>{kid.name}</Text>
                  <Text style={styles.date}>{kid.date}</Text>
                </View>
                {kid.paid ? (
                  <Badge label={kid.paid} tone="done" />
                ) : (
                  <Text style={[styles.kidAmount, rejected && styles.kidAmountRejected]}>{kid.amount}</Text>
                )}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}
