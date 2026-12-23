// 상환 캘린더 한 달 타일: 요일 줄과 날짜 칸. 약속이 있는 날 아래 점(피그마 F5f 2301:150), 주인 탁유진
// 점은 받을 약속 파랑, 갚을 약속 살구, 둘 다면 나란히 두 개(12.23 결정. 피그마는 올리브 점 하나). 색은 읽기 이름에도 말로 넣는다.
// 약속을 읽기 전(days null)에도 숫자는 보인다. 앞뒤 달 칸은 비운다. 날짜 칸은 한 주 56 높이 전체를 누른다.

import { Pressable, Text, View } from 'react-native';

import { dayDirections, dayLabelOf, DIRECTION_ROLE } from '@/domain/calendar';
import type { CalendarDay } from '@/types';
import { monthWeeks, type MonthKey } from '@/ui/calendarMonth';
import { roleColors } from '@/ui/roleColors';

import { styles } from './MonthTile.styles';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
/** 360 폭 화면에서 칸이 42 라 좌우로 넓혀 44 를 넘긴다 */
const DAY_SLOP = { left: 2, right: 2 };
/** 큰 글자 설정에서 숫자가 원 40 밖으로 나가지 않게 */
const MAX_SCALE = 1.4;

type Props = {
  month: MonthKey;
  today: string;
  days: readonly CalendarDay[] | null;
  selected: string | null;
  onPick: (date: string) => void;
};

export function MonthTile({ month, today, days, selected, onPick }: Props) {
  const byDate = days ? new Map(days.map((day) => [day.date, day])) : null;
  return (
    <View style={styles.root}>
      <View style={styles.week} aria-hidden>
        {WEEKDAYS.map((label) => (
          <Text key={label} style={styles.weekday}>
            {label}
          </Text>
        ))}
      </View>
      <View style={styles.weeks}>
        {monthWeeks(month).map((week, row) => (
          <View key={row} style={styles.week}>
            {week.map(({ date }, col) => {
              if (date === null) return <View key={col} style={styles.cell} />;
              const on = date === selected;
              const isToday = date === today;
              const directions = byDate ? dayDirections(byDate.get(date)) : undefined;
              return (
                <Pressable
                  key={col}
                  onPress={() => onPick(date)}
                  hitSlop={DAY_SLOP}
                  style={styles.cell}
                  accessibilityRole="button"
                  accessibilityLabel={dayLabelOf(date, isToday, directions)}
                  aria-selected={on}
                >
                  <View style={[styles.circle, isToday && styles.today, on && styles.on]}>
                    <Text style={[styles.day, isToday && styles.dayToday, on && styles.dayOn]} maxFontSizeMultiplier={MAX_SCALE}>
                      {Number(date.slice(-2))}
                    </Text>
                  </View>
                  {directions?.length ? (
                    <View style={styles.dots}>
                      {directions.map((direction) => (
                        <View key={direction} style={[styles.dot, { backgroundColor: roleColors[DIRECTION_ROLE[direction]].dot }]} />
                      ))}
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
