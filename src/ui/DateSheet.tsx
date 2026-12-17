// 날짜 고르기 알림창: 앱 안 달력(한 달 격자) + 「이날로 정하기」, 주인 진성민
// 사용자 12.17 결정 2: 새 의존성 없이 직접 그린다(웹에서도 같게). F3a, F3b 갚을 기한, 7o 날짜 고치기가 같이 쓴다.
// 모양은 Sheet(알림창) 하나에 달 넘기기 줄과 일~토 7칸 격자를 넣는다. min~max 밖의 날은 흐리고 누를 수 없다.
// 열 때마다 처음 보이는 달은 고른 값(없으면 min)의 달. 고른 날은 「이날로 정하기」를 눌러야 onPick 으로 넘긴다.
// 처음 값이 min~max 밖이면(예: 오래된 상대 제안의 기한) 고르지 않은 상태로 시작한다(pickableDate). 칸 높이는 터치 목표 44.

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { compareMonth, dayLabel, monthOf, monthTitle, monthWeeks, pickableDate, shiftMonth, type MonthKey } from './calendarMonth';
import { styles } from './DateSheet.styles';
import { Sheet } from './Sheet';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

type Props = {
  visible: boolean;
  /** 알림창 제목. 예: 「갚을 기한」 */
  title: string;
  /** 지금 고른 날 'YYYY-MM-DD'. 없으면 null */
  value: string | null;
  /** 고를 수 있는 첫날(포함) */
  min: string;
  /** 고를 수 있는 마지막 날(포함). 없으면 끝 없음 */
  max?: string;
  /** 고른 날 아래 한 줄. 예: 「이날까지 다 갚아요」 */
  note?: string;
  /** 주 버튼 글. 기본 「이날로 정하기」 */
  confirmLabel?: string;
  onPick: (date: string) => void;
  onClose: () => void;
};

export function DateSheet({ visible, title, value, min, max, note, confirmLabel = '이날로 정하기', onPick, onClose }: Props) {
  const initial = pickableDate(value, min, max);
  const start = (): MonthKey => monthOf(initial) ?? monthOf(min) ?? { year: 2027, month: 1 };
  const [month, setMonth] = useState<MonthKey>(start);
  const [picked, setPicked] = useState<string | null>(initial);
  // 열릴 때마다 고른 값과 그 달로 다시 시작한다(효과 대신 이전 값과 비교, React 「이전 값으로 상태 고치기」)
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setMonth(start());
      setPicked(initial);
    }
  }
  const minMonth = monthOf(min);
  const maxMonth = monthOf(max);
  const canPrev = !minMonth || compareMonth(month, minMonth) > 0;
  const canNext = !maxMonth || compareMonth(month, maxMonth) < 0;
  const weeks = monthWeeks(month, min, max);

  const body = (
    <View style={styles.root}>
      <View style={styles.nav}>
        <Pressable
          onPress={() => setMonth(shiftMonth(month, -1))}
          disabled={!canPrev}
          style={[styles.navButton, !canPrev && styles.navOff]}
          accessibilityRole="button"
          accessibilityLabel="이전 달"
        >
          <Text style={styles.navText}>‹</Text>
        </Pressable>
        <Text style={styles.month} accessibilityRole="header">
          {monthTitle(month)}
        </Text>
        <Pressable
          onPress={() => setMonth(shiftMonth(month, 1))}
          disabled={!canNext}
          style={[styles.navButton, !canNext && styles.navOff]}
          accessibilityRole="button"
          accessibilityLabel="다음 달"
        >
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>
      <View style={styles.week}>
        {WEEKDAYS.map((label) => (
          <Text key={label} style={styles.weekday}>
            {label}
          </Text>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((cell, col) => {
            if (!cell.date || cell.day === null) return <View key={col} style={styles.cell} />;
            const date = cell.date;
            const on = date === picked;
            return (
              <Pressable
                key={col}
                onPress={() => setPicked(date)}
                disabled={cell.disabled}
                style={[styles.cell, on && styles.cellOn]}
                accessibilityRole="button"
                accessibilityLabel={dayLabel(month, cell.day)}
                accessibilityState={{ selected: on, disabled: cell.disabled }}
              >
                <Text style={[styles.day, cell.disabled && styles.dayOff, on && styles.dayOn]}>{cell.day}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );

  return (
    <Sheet
      visible={visible}
      tag={null}
      title={title}
      body={body}
      primary={{ label: confirmLabel, onPress: () => (picked ? onPick(picked) : onClose()) }}
      secondary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
