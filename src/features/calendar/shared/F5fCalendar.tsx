// F5f 상환 캘린더(하단 탭), 피그마 F5f 새 판 s1 2301:138, s2, e1, e2, e3, 주인 탁유진
// 말풍선과 수달 → 판(달 넘기기, 달력 타일, 고른 날의 약속). 받을 약속은 파랑, 갚을 약속은 살구(점과 타일, 12.23 결정). 합계는 없다(12.07 회의, 12.20 결정).
// 데이터와 고른 날은 hooks/useCalendarMonth, 규칙과 글은 src/domain/calendar.ts.
// 이동: 약속 타일 → /contract/[id](F5a, F5c).

import { router, useScrollToTop } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dayTitle, monthLines, noPromiseLine } from '@/domain/calendar';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { monthTitle } from '@/ui/calendarMonth';
import { Otter } from '@/ui/Otter';
import { hangulWord } from '@/ui/textWrap';
import { colors, size, spacing } from '@/ui/theme';

import { styles } from './F5fCalendar.styles';
import { useCalendarMonth } from './hooks/useCalendarMonth';
import { CalendarArrow } from './parts/CalendarArrow';
import { CalendarFailed } from './parts/CalendarFailed';
import { MonthTile } from './parts/MonthTile';
import { PromiseTile } from './parts/PromiseTile';

/** 달 넘기기 원은 40 이라 누르는 곳을 48 로 */
const NAV_SLOP = spacing.xs;

type Props = {
  /** 떠 있는 하단 탭이 가리는 높이(useTabBarSpace). 탭 주소 파일이 재서 준다 */
  tabSpace: number;
};

export function F5fCalendar({ tabSpace }: Props) {
  const insets = useSafeAreaInsets();
  const go = useNavigateOnce();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // 캘린더 탭을 한 번 더 누르면 맨 위로
  useScrollToTop(scrollRef);
  const { month, today, days, selected, oneShots, failed, retrying, retry, move, isThisMonth, backToThisMonth, pick } = useCalendarMonth();

  const promises = days?.find((day) => day.date === selected)?.items;
  const lines = days ? monthLines(month, days.length) : (['약속 날을', '불러오는 중이에요'] as const);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.root}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: tabSpace + spacing.section }}
    >
      <Text style={styles.title} accessibilityRole="header">
        상환 캘린더
      </Text>
      {failed ? (
        <CalendarFailed onRetry={retry} retrying={retrying} onThisMonth={isThisMonth ? undefined : backToThisMonth} />
      ) : (
        <>
          <View style={styles.head}>
            <View style={styles.bubble} accessibilityLiveRegion="polite">
              <Text style={styles.line} {...hangulWord}>{lines.join('\n')}</Text>
              {days === null ? null : days.length > 0 ? (
                <Text style={styles.sub} {...hangulWord}>{'점 찍힌 날을 누르면\n그날 약속이 보여요'}</Text>
              ) : (
                <Text style={styles.sub} {...hangulWord} accessibilityLabel="이전 달 버튼을 누르면 지난달을 볼 수 있어요">
                  {'‹ 를 누르면\n지난달을 볼 수 있어요'}
                </Text>
              )}
            </View>
            <View style={styles.otter}>
              <Otter pose="calendarMoney" place="center" width={size.otterHand} />
            </View>
          </View>
          <View style={styles.plate}>
            <View style={styles.nav}>
              <Pressable onPress={() => move(-1)} hitSlop={NAV_SLOP} style={styles.navButton} accessibilityRole="button" accessibilityLabel="이전 달">
                <CalendarArrow to="left" color={colors.action} />
              </Pressable>
              <Text style={styles.month} accessibilityRole="header">
                {monthTitle(month)}
              </Text>
              <Pressable onPress={() => move(1)} hitSlop={NAV_SLOP} style={styles.navButton} accessibilityRole="button" accessibilityLabel="다음 달">
                <CalendarArrow to="right" color={colors.action} />
              </Pressable>
            </View>
            <MonthTile month={month} today={today} days={days} selected={selected} onPick={pick} />
            {days === null ? (
              <View style={styles.none}>
                <ActivityIndicator color={colors.action} accessibilityLabel="약속을 불러오는 중" />
              </View>
            ) : selected === null ? null : promises ? (
              <View style={styles.day}>
                <Text style={styles.dayTitle} accessibilityRole="header">
                  {dayTitle(selected)}
                </Text>
                {promises.map((item) => (
                  <PromiseTile
                    key={`${item.contractId}-${item.installmentId}`}
                    item={item}
                    oneShot={oneShots?.has(item.contractId) ?? false}
                    onPress={() => go(() => router.push({ pathname: '/contract/[id]', params: { id: String(item.contractId) } }))}
                  />
                ))}
              </View>
            ) : (
              <View style={styles.none}>
                <Text style={styles.noneText}>{noPromiseLine(selected)}</Text>
              </View>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}
