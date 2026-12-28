// F9a 알림함(빌린 사람), F9b 알림함(빌려준 사람), 피그마 12.20 F9a 2355:10, F9b 2357:10. 주소 하나를 둘 다 보는 화면, 주인 탁유진(16번)
// 피그마의 「받을 약속 / 갚을 약속」 두 칸은 12-28 사용자 결정으로 한 목록이 됐다. 어느 쪽인지는 카드의 색과 알약이 말한다(parts/NoticeCard).
// 머리줄(뒤로, 「모두 읽음」) → 말풍선과 수달 → 판 「내 알림」(칩, 「오늘」과 「지난 알림」 카드).
// 데이터와 고른 칩은 hooks/useInboxView, 알림을 눌러 여는 일은 hooks/useOpenNotice, 글과 갈 곳은 domain/inbox.ts, inboxOpen.ts.
// 홈의 종으로 들어온다. 뒤로는 안드로이드와 같이 홈(하단 탭의 첫 칸), 알림에서 연 화면에서 돌아오면 칩과 스크롤이 그대로다.

import { router } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { keepTurnName } from '@/domain/inbox';
import { RoundBackButton } from '@/ui/RoundBackButton';
import { StepCard } from '@/ui/StepCard';
import { hangulWord } from '@/ui/textWrap';
import { colors, spacing } from '@/ui/theme';

import { LoadFailedSheet, NoticeSheet } from './F9Inbox.dialogs';
import { styles } from './F9Inbox.styles';
import { useInboxView } from './hooks/useInboxView';
import { useNearEnd } from './hooks/useNearEnd';
import { useOpenNotice } from './hooks/useOpenNotice';
import { CategoryChips } from './parts/CategoryChips';
import { EmptyTile } from './parts/EmptyTile';
import { HeadOtter } from './parts/HeadOtter';
import { InboxSkeleton } from './parts/InboxSkeleton';
import { NoticeCard } from './parts/NoticeCard';
import { TextButton } from './parts/TextButton';

/** 하단 탭 판 위로 흰 가림판이 올라오는 높이 */
const COVER_ABOVE_TABS = 60;

const HOME = '/(tabs)/home';
const goHome = () => router.replace(HOME);
const goBack = () => (router.canGoBack() ? router.back() : goHome());

type Props = {
  /** 떠 있는 하단 탭이 가리는 높이(useTabBarSpace). 탭 주소 파일이 재서 준다 */
  tabSpace: number;
};

export function F9Inbox({ tabSpace }: Props) {
  const insets = useSafeAreaInsets();
  const { nearEnd, scrollProps } = useNearEnd();
  const inbox = useInboxView(nearEnd);
  const coverHeight = tabSpace + COVER_ABOVE_TABS;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        <RoundBackButton onPress={goBack} />
        <Text style={styles.title} accessibilityRole="header">
          알림함
        </Text>
        {inbox.ready ? (
          <Pressable
            onPress={inbox.readAll}
            disabled={!inbox.canReadAll}
            hitSlop={spacing.s}
            accessibilityRole="button"
            accessibilityLabel="모두 읽음"
            accessibilityState={{ disabled: !inbox.canReadAll, busy: inbox.readingAll }}
            style={({ pressed }) => [styles.readAll, !inbox.canReadAll && styles.readAllOff, pressed && styles.pressed]}
          >
            <Text style={styles.readAllText}>모두 읽음</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView
        style={styles.scroll}
        // 끝까지 내리면 판이 가림판 위에 다 보인다
        contentContainerStyle={{ paddingBottom: coverHeight }}
        refreshControl={
          inbox.ready ? <RefreshControl refreshing={inbox.refreshing} onRefresh={inbox.refresh} tintColor={colors.action} colors={[colors.action]} /> : undefined
        }
        {...scrollProps}
      >
        {inbox.ready ? <InboxBody inbox={inbox} /> : <InboxSkeleton loading={!inbox.failed} />}
      </ScrollView>
      {/* 가림판은 누름도 막는다(안 보이는 줄이 눌리지 않게). 하단 탭은 이 위에 그려진다 */}
      <View style={[styles.cover, { height: coverHeight }]} />
      <LoadFailedSheet visible={inbox.failed} retrying={inbox.retrying} onRetry={inbox.retry} onHome={goHome} />
    </View>
  );
}

type Ready = Extract<ReturnType<typeof useInboxView>, { ready: true }>;

function InboxBody({ inbox }: { inbox: Ready }) {
  const { bubble, sections, hasChips } = inbox;
  const { open, openingId, dialog, openFromDialog, repayFromDialog, closeDialog } = useOpenNotice();
  return (
    <>
      <View style={styles.head}>
        <View style={styles.bubble} accessibilityLiveRegion="polite">
          <Text style={styles.lead} {...hangulWord}>
            {bubble.lead}
          </Text>
          <Text style={styles.line} accessibilityLabel={bubble.title} {...hangulWord}>
            {keepTurnName(bubble.title)}
          </Text>
        </View>
        <HeadOtter glasses={bubble.unread} />
      </View>
      <View style={styles.plate}>
        <StepCard header={{ title: '내 알림' }}>
          <View>
            {hasChips ? <CategoryChips value={inbox.category} onPick={inbox.pickCategory} /> : null}
            {sections === null ? (
              <View style={styles.wait}>
                {inbox.chipFailed ? (
                  <>
                    <Text style={styles.waitText}>알림을 불러오지 못했어요</Text>
                    <TextButton label="다시 불러오기" onPress={inbox.retryChip} />
                  </>
                ) : (
                  <ActivityIndicator color={colors.action} accessibilityLabel="알림을 불러오는 중" />
                )}
              </View>
            ) : sections.length === 0 ? (
              <View style={hasChips && styles.empty}>
                <EmptyTile view={inbox.empty} onShowAll={() => inbox.pickCategory('ALL')} />
              </View>
            ) : (
              sections.map((section) => (
                <View key={section.key} style={styles.section}>
                  <Text style={styles.sectionTitle} accessibilityRole="header">
                    {section.title}
                  </Text>
                  <View style={styles.cards}>
                    {section.items.map((notice) => (
                      <NoticeCard key={notice.notificationId} notice={notice} today={inbox.today} opening={openingId === notice.notificationId} onPress={open} />
                    ))}
                  </View>
                </View>
              ))
            )}
            {inbox.more ? (
              <View style={styles.more}>
                {inbox.more === 'failed' ? (
                  <TextButton label="다음 알림 다시 불러오기" onPress={inbox.readMore} />
                ) : (
                  <ActivityIndicator color={colors.action} accessibilityLabel="다음 알림을 불러오는 중" />
                )}
              </View>
            ) : null}
          </View>
        </StepCard>
      </View>
      <NoticeSheet shown={dialog} onOpen={openFromDialog} onRepay={repayFromDialog} onClose={closeDialog} />
    </>
  );
}
