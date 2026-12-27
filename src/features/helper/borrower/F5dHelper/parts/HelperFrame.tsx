// F5d 화면 틀: 제목(뒤로 버튼 없음) + 말풍선과 수달 + 초록 판 + 아래 고정 버튼(하단 탭 판 위). 주인 탁유진
// 단계마다 틀을 새로 그려서 화면이 바뀌면 맨 위부터 보인다. 하단 탭을 다시 누르면 맨 위로(useScrollToTop).
// 키 작은 화면이나 큰 글자에서는 버튼을 고정하지 않고 판 아래에 이어 그린다(버튼이 화면을 다 가리지 않게).

import { useScrollToTop } from 'expo-router';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Bubble } from '@/domain/helper';
import { Otter, type OtterPose } from '@/ui/Otter';
import { hangulWord } from '@/ui/textWrap';
import { colors, spacing } from '@/ui/theme';

import { OTTER_REST, styles } from './HelperFrame.styles';

/** 글자 배율로 나눈 화면 높이가 이보다 작으면 버튼을 고정하지 않는다 */
const PIN_MIN_HEIGHT = 700;

/**
 * 수달 칸(피그마 칸 크기)과 그림 폭. 칸 위끝(101)과 판 윗선(226)은 모든 화면이 같고, 판이 수달 앞이라 아래 15(높이 135 는 10)가 가려진다.
 * 그림은 칸 안에 다 들어가게 가운데(2444:87 등). 만세만 칸 폭에 맞추고 머리부터 보인다(2444:1749, 2444:2282)
 */
const OTTER_FIT = {
  calendarMoney: { width: 140, height: 140, image: 140 },
  coin: { width: 140, height: 140, image: 138 },
  scratchSweat: { width: 140, height: 140, image: 116 },
  glassesRead: { width: 140, height: 135, image: 129 },
  peek: { width: 140, height: 135, image: 139 },
  handsUp: { width: 150, height: 140, image: 150 },
} satisfies Partial<Record<OtterPose, { width: number; height: number; image: number }>>;

/** F5d 에서 쓰는 수달 */
export type HelperPose = keyof typeof OTTER_FIT;

type Props = {
  bubble: Bubble;
  pose: HelperPose;
  /** 하단 탭 판이 가리는 높이 */
  tabSpace: number;
  children: ReactNode;
  footer?: ReactNode;
  /** 바뀌면 맨 위로 올린다(「다른 안 보기」로 같은 자리에 다른 안을 보일 때) */
  topKey?: number;
};

export function HelperFrame({ bubble, pose, tabSpace, children, footer, topKey }: Props) {
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const shownKey = useRef(topKey);
  useEffect(() => {
    if (shownKey.current === topKey) return;
    shownKey.current = topKey;
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [topKey]);
  const fit = OTTER_FIT[pose];
  const pinned = height / fontScale >= PIN_MIN_HEIGHT;
  const bottom = tabSpace + spacing.gutter;
  const buttons = footer ? <View style={[styles.footer, pinned ? null : styles.footerFlow, { paddingBottom: bottom }]}>{footer}</View> : null;
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: pinned && buttons ? spacing.xl : buttons ? 0 : bottom }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <Text style={styles.title} accessibilityRole="header">
          상환 일정 도우미
        </Text>
        <View style={styles.head}>
          <View style={styles.bubble} accessible accessibilityLabel={`${bubble.lead}, ${bubble.title.replace(/\n/g, ' ')}`}>
            <Text style={styles.lead} {...hangulWord}>
              {bubble.lead}
            </Text>
            <Text style={styles.line} {...hangulWord}>
              {bubble.title}
            </Text>
          </View>
          <View style={[styles.otterSlot, { width: fit.width }]}>
            <View style={[styles.otter, pose === 'handsUp' && styles.otterTop, { height: fit.height, bottom: OTTER_REST - fit.height }]}>
              <Otter pose={pose} place="center" width={fit.image} />
            </View>
          </View>
        </View>
        <View style={styles.plate}>{children}</View>
        {pinned ? null : buttons}
      </ScrollView>
      {pinned ? buttons : null}
    </KeyboardAvoidingView>
  );
}

/** 아직 읽는 중일 때의 말풍선 */
export const LOADING_BUBBLE = { lead: '상환 일정 도우미', title: '불러오는 중' };

/** 처음 불러오는 동안의 빈 판. 읽기 도구에는 불러오는 중으로 */
export function LoadingPlate({ spinning }: { spinning: boolean }) {
  return <View style={styles.emptyPlate}>{spinning ? <ActivityIndicator color={colors.action} accessibilityLabel="불러오는 중이에요" /> : null}</View>;
}
