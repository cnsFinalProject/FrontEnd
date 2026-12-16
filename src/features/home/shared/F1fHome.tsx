// F1f 홈(약속 있음), 피그마 1208 프론트 12.10 판 1649:226(섹션 1649:209), 둘 다 보는 화면, 주인 탁유진
// 위에서부터: 로고와 종 → 수달 + 말풍선(「도윤님, 안녕하세요 / 약속 3건, 같이 챙겨요」) → 받을 돈 / 갚을 돈 타일 판
// → 「내 약속」 판(「완납 포함」, 받을 약속 / 갚을 약속 고르기, 카드) → 떠 있는 「+ 가족한테 돈 빌리기」와 흰 가림판 → 하단 탭.
// 이동: 카드 → 약속 상세 /contract/[id](F5a, F5c), 빌려주는 사람의 연결 단계 카드 → /connect/qr(F2a), 「가족한테 돈 빌리기」 → /connect(F2a), 돈 타일 → 아래 목록을 그쪽만(12.16 결정).
// 숫자는 서버 값(API-CTR-01 카드, API-TR-01 요약)을 src/domain/homeCards.ts 가 합친 것.

import { router, useScrollToTop } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ALL_KINDS, onlyKind, toggleKind, type HomeCardView, type HomeCounts } from '@/domain/homeCards';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { MeSummary, Role } from '@/types';
import { MoneyTile } from '@/ui/MoneyTile';
import { Otter } from '@/ui/Otter';
import { useTabBarSpace } from '@/ui/TabBar';
import { colors, layout, size } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { Toggle } from '@/ui/Toggle';

import { styles } from './F1fHome.styles';
import { BorrowButton } from './parts/BorrowButton';
import { ContractCard } from './parts/ContractCard';
import { HomeHeader } from './parts/HomeHeader';
import { KindFilter } from './parts/KindFilter';
import { usePillPhase } from './parts/usePillPhase';

type Props = {
  views: HomeCardView[];
  counts: HomeCounts;
  summary: MeSummary;
  firstName: string | null;
  includeCompleted: boolean;
  onIncludeCompleted: (value: boolean) => void;
  /** 다시 읽기. 둘 다 됐으면 true */
  onRefresh: () => Promise<boolean>;
};

/** 버튼 위 흰 가림판이 투명에서 흰색이 되는 높이(12.10 F1f 1684:49 가림판 위 658 ~ 버튼 위 698) */
const FADE_ABOVE_BUTTON = 40;

export function F1fHome({ views, counts, summary, firstName, includeCompleted, onIncludeCompleted, onRefresh }: Props) {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const go = useNavigateOnce();
  const { showStatus, reduceMotion } = usePillPhase();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // 홈 탭을 홈에서 한 번 더 누르면 맨 위로
  useScrollToTop(scrollRef);

  const [filter, setFilter] = useState(ALL_KINDS);
  const [refreshing, setRefreshing] = useState(false);
  const panelY = useRef(0);

  const buttonBottom = tabSpace + layout.tabBarGap;
  const coverHeight = FADE_ABOVE_BUTTON + size.buttonHome + buttonBottom;

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      // 앞 결과가 있으면 실패해도 화면은 그대로라, 옛 값을 보고 있다는 것을 알린다(글은 새로 지음)
      if (!(await onRefresh())) toast('새로 불러오지 못했어요', { sub: '잠시 뒤 다시 당겨 주세요' });
    } finally {
      setRefreshing(false);
    }
  }, [onRefresh]);

  const showOnly = (role: Role) => {
    setFilter(onlyKind(role));
    scrollRef.current?.scrollTo({ y: panelY.current, animated: true });
  };
  // 빌려주는 사람의 연결 단계 카드는 연결 화면(F2a), 나머지는 약속 상세(src/domain/homeCards.ts cardDestination)
  const openCard = useCallback(
    (view: HomeCardView) =>
      go(() =>
        view.open === 'connectQr'
          ? router.push({ pathname: '/connect/qr', params: { contractId: String(view.contractId) } })
          : router.push({ pathname: '/contract/[id]', params: { id: String(view.contractId) } }),
      ),
    [go],
  );

  const shown = views.filter((view) => filter[view.role]);
  const emptyText = filter.lender ? '받을 약속이 없어요' : '갚을 약속이 없어요';

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.action} colors={[colors.action]} />}
      >
        <HomeHeader />
        <View style={styles.greet}>
          <View style={styles.otter}>
            <Otter pose="peek" place="center" width={size.otterHome} />
          </View>
          <View style={styles.bubble}>
            <Text style={styles.hello}>{firstName ? `${firstName}님, 안녕하세요` : '안녕하세요'}</Text>
            <Text style={styles.line}>{`약속 ${counts.cards}건, 같이 챙겨요`}</Text>
          </View>
        </View>
        <View style={styles.tilePlate}>
          <MoneyTile
            role="lender"
            won={summary.toReceive}
            count={counts.owing.lender}
            onPress={() => showOnly('lender')}
            accessibilityHint="아래 목록에 받을 약속만 보여요"
          />
          <MoneyTile
            role="borrower"
            won={summary.toRepay}
            count={counts.owing.borrower}
            onPress={() => showOnly('borrower')}
            accessibilityHint="아래 목록에 갚을 약속만 보여요"
          />
        </View>
        <View
          style={[styles.panel, { paddingBottom: coverHeight + styles.panel.paddingTop }]}
          onLayout={(event) => {
            panelY.current = event.nativeEvent.layout.y;
          }}
        >
          <View style={styles.panelHead}>
            <Text style={styles.panelTitle} accessibilityRole="header">
              내 약속
            </Text>
            <View style={styles.completed}>
              <Text style={styles.completedText} aria-hidden>
                완납 포함
              </Text>
              <Toggle size="sm" value={includeCompleted} onValueChange={onIncludeCompleted} accessibilityLabel="완납 포함" />
            </View>
          </View>
          <KindFilter filter={filter} counts={counts.byRole} onToggle={(role) => setFilter((value) => toggleKind(value, role))} />
          <View style={styles.cards}>
            {shown.length > 0 ? (
              shown.map((view) => (
                <ContractCard key={view.contractId} view={view} showStatus={showStatus} reduceMotion={reduceMotion} onPress={openCard} />
              ))
            ) : (
              <Text style={styles.empty}>{emptyText}</Text>
            )}
          </View>
        </View>
      </ScrollView>
      {/* 흰 가림판은 누름도 막는다(가려진 카드가 눌리지 않게). 하단 탭은 이 위에 그려져 그대로 눌린다 */}
      <View style={[styles.cover, { height: coverHeight }]}>
        <View style={[styles.button, { bottom: buttonBottom }]}>
          <BorrowButton onPress={() => go(() => router.push('/connect'))} />
        </View>
      </View>
    </View>
  );
}
