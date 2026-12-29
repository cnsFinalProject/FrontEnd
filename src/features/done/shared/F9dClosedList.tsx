// F9d 끝난 약속 보기, 두 역할 같은 화면, 주인 탁유진(13번, WBS 4.5.13)
// 피그마 12.20 F9d 2366:52(긴 화면 2366:55). 앱바 「끝난 약속 보기」, 말풍선 「도윤님, 끝난 약속 5건 / 약속한 두 사람만⏎볼 수 있어요」(안경 수달),
// 판 「끝난 약속 목록」(1 / 2): 「상대 아이디로 찾기」 칸 + 「찾기」, 기간 줄(「전체」 또는 「2027.01.01 ~ 2027.03.31」 ›), 상태 칩(전체, 완납,
// 취소와 협상 종료, 결정 9), 해마다 묶은 줄(최신부터, 줄을 누르면 그 약속의 끝난 약속 상세 F9e, 결정 5) + 「누르면 그 약속의 기록을 볼 수 있어요」.
// 기간 줄을 누르면 판 「기간 고르기」(2 / 2)가 열리고 아래 고정 「이 기간으로 보기」가 생긴다(s2). 칩을 누르면 오늘을 끝 날짜로 두 칸을 채우고,
// 칸을 고치면 칩이 꺼진다. 「전체」는 칸을 비운다(결정 10). 시작이 끝보다 늦으면 b4(시작 칸 빨강 + 빨간 글, 버튼 흐림 + 「날짜를 고치면 볼 수 있어요」).
// 덜 친 날짜는 빨간 글 없이 버튼만 흐리다(피그마에 없는 상태).
// 검색과 거르기는 서버가 한다(API-CTR-01 scope=CLOSED, closedType, peerLoginId, from, to, 결정 11). 앱은 받은 줄을 해마다 묶기만 한다.
// 상태: b1 기간으로 거른 목록, b2 그 아이디와 끝난 약속이 없음(「다시 찾기」는 칸을 비우고 전체로), b3 끝난 약속이 하나도 없음(찾기, 기간, 칩을 숨김,
// 편안한 수달, 번호 원 1 만 있고 n / N 없음, 2366:362), b4 기간 틀림, b6 그 기간에 없음(「기간 다시 고르기」 → s2), a1 불러오지 못함(ClosedFallback).
// 상태 칩만으로 거른 결과가 없을 때는 피그마에 없어 가안 글(「끝난 약속이 없어요」 / 「다른 상태를 골라 보세요」)을 쓴다.
// 화면 전체 a1 은 조건 없는 목록을 처음부터 읽지 못했을 때만이다. 거른 목록을 읽지 못하면 찾기, 기간, 칩은 그대로 두고 목록 자리에
// 「끝난 약속을 불러오지 못했어요」 + 「다시 불러오기」(가안), 이미 보이던 목록의 다시 읽기 실패는 목록을 그대로 둔다.
// 조건을 바꾼 뒤 새 결과가 오기 전에는 앞 목록을 흐리게 두고 위에 도는 표시를 둔다. 긴 이름과 아이디는 「…」로 줄고 금액은 자르지 않는다.
// 화면이 보일 때마다 목록을 새로 읽는다(방금 끝난 약속이 빠지지 않게, useRereadClosedLists). 고른 조건, 스크롤, 보던 목록은 그대로다.
// 서버가 금액을 주지 않은 줄은 금액 타일을 그리지 않는다(MISSING.md).
// 한 번에 20건씩 읽고, 끝 가까이 내리면 다음 쪽을 이어 읽는다(12-29, 알림함과 같음). 다음 쪽만 읽지 못하면 목록은 두고 끝에 「다음 약속 다시 불러오기」(가안).
// 「기간 고르기」 판이 목록 아래에 있어, 고르는 동안에는 이어 읽지 않고 읽던 다음 쪽도 멈춘다(판이 밀려나지 않게).

import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { closedListToday, contractKeys, useClosedContracts, type ClosedFilter } from '@/api/contract';
import { useMe } from '@/api/user';
import {
  checkPeriod,
  closedCardsOf,
  closedCountLead,
  closedTypeOf,
  dotDay,
  groupByYear,
  PERIOD_CHIPS,
  PERIOD_FIX_REASON,
  PERIOD_ORDER_ERROR,
  periodOfChip,
  periodRowText,
  STATUS_CHIPS,
  type ClosedRowView,
  type PeriodChip,
  type StatusChip,
} from '@/domain/closed';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useNearEnd } from '@/lib/useNearEnd';
import { Avatar } from '@/ui/Avatar';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { ClearIcon } from '../../connect/shared/parts/ConnectIcons';
import { FitText } from '../../contract/shared/parts/FitText';
import { ClosedFallback } from './ClosedFallback';
import { OTTER_140_CROP, styles as page } from './closed.styles';
import { styles } from './F9dClosedList.styles';
import { useRereadClosedLists } from './hooks/useRereadClosedLists';
import { QuietButton, RetryTile, WaitingTile } from './parts/ClosedParts';
import { DateBox, SearchBox } from './parts/DateBox';

const TITLE = '끝난 약속 보기';

type Period = { from: string; to: string } | null;

export function F9dClosedList() {
  const go = useNavigateOnce();
  const queryClient = useQueryClient();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const today = closedListToday();
  const me = useMe();

  // 적용한 조건(서버에 보내는 값)
  const [loginId, setLoginId] = useState('');
  const [status, setStatus] = useState<StatusChip>('all');
  const [period, setPeriod] = useState<Period>(null);
  // 칸에 친 아이디, 기간 고르기(s2) 칸
  const [text, setText] = useState('');
  const [picking, setPicking] = useState(false);
  const [chip, setChip] = useState<PeriodChip | null>('all');
  const [fromField, setFromField] = useState('');
  const [toField, setToField] = useState('');

  const all = useClosedContracts();
  const filter: ClosedFilter = {
    ...(closedTypeOf(status) ? { closedType: closedTypeOf(status) } : null),
    ...(loginId ? { peerLoginId: loginId } : null),
    ...(period ? { from: period.from, to: period.to } : null),
  };
  // 조건을 바꾼 뒤 새 결과가 오기 전에는 앞 결과를 흐리게 두고 도는 표시(useClosedContracts placeholderData)
  const filtered = useClosedContracts(filter);
  const pages = filtered.data?.pages;
  const shown = useMemo(() => pages && closedCardsOf(pages), [pages]);
  // 새 조건의 결과를 기다리는 중(앞 결과를 흐리게 보이는 중)
  const changing = filtered.isPlaceholderData;
  // 「찾기」의 도는 표시는 새 결과를 기다릴 때만(화면이 다시 보여 뒤에서 새로 읽는 동안은 그대로)
  const searching = changing || (filtered.isFetching && !shown);
  useRereadClosedLists('pages');

  // 이어 읽기. 다른 읽기가 끝난 뒤에 보내고(돌고 있는 새로 읽기를 끊지 않는다), 실패하면 멈춰 끝의 버튼을 기다린다
  const { nearEnd, scrollProps } = useNearEnd();
  const { fetchNextPage } = filtered;
  const readMore = useCallback(() => void fetchNextPage({ cancelRefetch: false }), [fetchNextPage]);
  const canReadMore = nearEnd && !picking && !changing && filtered.hasNextPage && !filtered.isFetching && !filtered.isFetchNextPageError;
  useEffect(() => {
    if (canReadMore) readMore();
  }, [canReadMore, readMore]);
  // 다시 보내는 동안에도 앞 실패가 남아 있어 읽는 중부터 본다
  const more = picking ? null : filtered.isFetchingNextPage ? 'loading' : filtered.isFetchNextPageError ? 'failed' : null;

  // 앱바 뒤로. 첫 목록을 받기 전의 빈 틀도 같다
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/me');
  };

  // 전체 목록(조건 없음)을 처음부터 읽지 못해 그릴 것이 없을 때만 화면 전체 a1(또는 빈 틀). 거른 목록 실패는 목록 자리에서 보인다
  if (!all.data) {
    return <ClosedFallback screen="F9d" error={all.isError ? all.error : null} onRetry={() => void all.refetch()} retrying={all.isFetching} onBack={back} />;
  }

  // 첫 쪽의 건수. 다음 쪽을 읽는 사이 끝난 약속은 새로 읽을 때 목록과 건수에 같이 들어온다
  const total = all.data.pages[0].totalCount;
  const none = total === 0;
  const groups = shown ? groupByYear(shown) : [];
  const lead = closedCountLead(me.data?.name, total);
  const check = checkPeriod(fromField, toField);
  const canApply = check.kind === 'all' || check.kind === 'range';

  const find = () => setLoginId(text.trim());
  const clearSearch = () => {
    setText('');
    setLoginId('');
  };
  const openPicker = () => {
    setFromField(period ? dotDay(period.from) : '');
    setToField(period ? dotDay(period.to) : '');
    setChip(period ? null : 'all');
    setPicking(true);
    if (filtered.isFetchingNextPage) void queryClient.cancelQueries({ queryKey: contractKeys.closedPagesOf(filter), exact: true });
    // 판 2 가 그려진 뒤 아래로
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 0);
  };
  const pickChip = (value: PeriodChip) => {
    const range = periodOfChip(value, today);
    setChip(value);
    setFromField(range ? dotDay(range.from) : '');
    setToField(range ? dotDay(range.to) : '');
  };
  const editFrom = (value: string) => {
    setChip(null);
    setFromField(value);
  };
  const editTo = (value: string) => {
    setChip(null);
    setToField(value);
  };
  const apply = () => {
    if (check.kind === 'all') setPeriod(null);
    else if (check.kind === 'range') setPeriod({ from: check.from, to: check.to });
    else return;
    setPicking(false);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };
  const openRow = (row: ClosedRowView) => go(() => router.push({ pathname: '/contract/[id]/done', params: { id: String(row.contractId) } }));

  const footer = picking ? (
    <View style={styles.footer}>
      {check.kind === 'order' ? <Text style={styles.reason}>{PERIOD_FIX_REASON}</Text> : null}
      <Button label="이 기간으로 보기" onPress={apply} faded={!canApply} />
    </View>
  ) : undefined;

  let list;
  if (none) {
    list = <WaitingTile empty title="아직 끝난 약속이 없어요" sub="약속이 끝나면 여기에 모여요" />;
  } else if (!shown) {
    // 거른 목록을 읽지 못함(찾기, 기간, 칩은 그대로 두고 목록 자리에, 가안). 이미 보이던 목록의 다시 읽기 실패는 목록을 그대로 둔다(data 가 있음)
    list = filtered.isError ? (
      <RetryTile title="끝난 약속을 불러오지 못했어요" onRetry={() => void filtered.refetch()} retrying={filtered.isFetching} />
    ) : (
      <View style={styles.listLoading} accessible accessibilityLabel="끝난 약속을 불러오는 중">
        <ActivityIndicator color={colors.action} />
      </View>
    );
  } else if (shown.length === 0) {
    list = loginId ? (
      <WaitingTile empty title="이 아이디와 끝난 약속이 없어요" sub="아이디를 다시 확인해 주세요">
        <QuietButton tone="olive" label="다시 찾기" onPress={clearSearch} />
      </WaitingTile>
    ) : period ? (
      <WaitingTile empty title="이 기간에 끝난 약속이 없어요" sub="기간을 넓혀 보세요">
        <QuietButton tone="olive" label="기간 다시 고르기" onPress={openPicker} />
      </WaitingTile>
    ) : (
      <WaitingTile empty title="끝난 약속이 없어요" sub="다른 상태를 골라 보세요" />
    );
  } else {
    list = (
      <>
        {groups.map((group) => (
          <View key={group.year}>
            <Text style={styles.year} accessibilityRole="header">
              {group.year}
            </Text>
            <View style={styles.tile}>
              {group.rows.map((row) => (
                <ClosedRow key={row.contractId} row={row} onPress={() => openRow(row)} />
              ))}
            </View>
          </View>
        ))}
        {more ? (
          <View style={styles.more}>
            {more === 'loading' ? (
              <ActivityIndicator color={colors.action} accessibilityLabel="다음 약속을 불러오는 중" />
            ) : (
              <QuietButton tone="olive" label="다음 약속 다시 불러오기" onPress={readMore} />
            )}
          </View>
        ) : null}
        <Text style={styles.hint}>누르면 그 약속의 기록을 볼 수 있어요</Text>
      </>
    );
  }

  // 새 조건의 결과가 오기 전: 앞 결과를 흐리게 + 위에 도는 표시(읽기 도구는 「불러오는 중」)
  const listArea = changing ? (
    <View accessibilityState={{ busy: true }}>
      <View style={styles.changing} accessible accessibilityLabel="끝난 약속을 불러오는 중" accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.action} />
      </View>
      <View style={styles.faded} pointerEvents="none">
        {list}
      </View>
    </View>
  ) : (
    list
  );

  return (
    <Page title={TITLE} footer={footer} onBack={back} scrollRef={scrollRef} {...scrollProps}>
      <View style={page.content}>
        <BubbleHeader
          lead={{ kind: 'note', text: lead }}
          title={'약속한 두 사람만\n볼 수 있어요'}
          otter={none ? 'peek' : 'glassesRead'}
          otterSide="right"
          otterCrop={OTTER_140_CROP}
        />
        <View style={page.plates}>
          <StepCard header={none ? { index: 1, title: '끝난 약속 목록' } : { index: 1, total: 2, title: '끝난 약속 목록' }}>
            {none ? null : (
              <>
                <SearchBox
                  value={text}
                  onChange={setText}
                  onSubmit={find}
                  right={
                    <View style={styles.fieldRight}>
                      {text ? (
                        <Pressable onPress={clearSearch} accessibilityRole="button" accessibilityLabel="아이디 지우기" style={({ pressed }) => [styles.clear, pressed && styles.pressed]}>
                          <View style={styles.clearMark}>
                            <ClearIcon size={size.sumCheck} color={colors.muted} />
                          </View>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={find}
                        accessibilityRole="button"
                        accessibilityLabel="찾기"
                        accessibilityState={{ busy: searching }}
                        style={({ pressed }) => [styles.find, pressed && styles.pressed]}
                      >
                        <View style={styles.findFace}>
                          {searching && loginId ? (
                            <ActivityIndicator size="small" color={colors.surface} accessibilityLabel="찾는 중" />
                          ) : (
                            <Text style={styles.findText}>찾기</Text>
                          )}
                        </View>
                      </Pressable>
                    </View>
                  }
                />
                <Pressable
                  onPress={openPicker}
                  accessibilityRole="button"
                  accessibilityLabel={`기간 ${periodRowText(period)}, 기간 고르기`}
                  style={({ pressed }) => [styles.period, pressed && styles.pressed]}
                >
                  <Text style={styles.periodLabel}>기간</Text>
                  <Text style={styles.periodValue}>{periodRowText(period)}</Text>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>
                <Chips items={STATUS_CHIPS} value={status} onPick={setStatus} />
              </>
            )}
            {listArea}
          </StepCard>
          {picking && !none ? (
            <StepCard header={{ index: 2, total: 2, title: '기간 고르기' }}>
              <Chips items={PERIOD_CHIPS} value={chip} onPick={pickChip} />
              <View style={styles.dateRow}>
                <View style={styles.dateField}>
                  <Text style={styles.label}>시작 날짜</Text>
                  <DateBox label="시작 날짜" value={fromField} onChange={editFrom} error={check.kind === 'order'} />
                </View>
                <Text style={styles.tilde}>~</Text>
                <View style={styles.dateField}>
                  <Text style={styles.label}>끝 날짜</Text>
                  <DateBox label="끝 날짜" value={toField} onChange={editTo} error={false} />
                </View>
              </View>
              {check.kind === 'order' ? (
                <Text style={styles.error} accessibilityLiveRegion="polite">
                  {PERIOD_ORDER_ERROR}
                </Text>
              ) : null}
              <Text style={styles.basis}>끝난 날 기준으로 걸러요</Text>
            </StepCard>
          ) : null}
        </View>
      </View>
    </Page>
  );
}

function Chips<T extends string>({ items, value, onPick }: { items: readonly { value: T; label: string }[]; value: T | null; onPick: (value: T) => void }) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {items.map((item) => {
        const on = item.value === value;
        return (
          <Pressable
            key={item.value}
            onPress={() => onPick(item.value)}
            accessibilityRole="radio"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: on, checked: on }}
            style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ClosedRow({ row, onPress }: { row: ClosedRowView; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={row.accessibilityLabel} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <Avatar name={row.name} size="md" />
      <View style={styles.rowTexts}>
        <View style={styles.nameLine}>
          <Text style={styles.name} numberOfLines={1}>
            {row.name}
          </Text>
          {row.loginId ? (
            <Text style={styles.loginId} numberOfLines={1}>
              {row.loginId}
            </Text>
          ) : null}
        </View>
        <View style={styles.stateLine}>
          <View style={[styles.pill, row.pill.tone === 'done' ? styles.pillDone : styles.pillQuiet]}>
            <Text style={[styles.pillText, row.pill.tone === 'done' ? styles.pillTextDone : styles.pillTextQuiet]}>{row.pill.text}</Text>
          </View>
          <Text style={styles.endDate}>{row.endDate}</Text>
        </View>
      </View>
      {row.tile ? <AmountTileView tile={row.tile} /> : null}
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

/** 줄 오른쪽 금액 타일 80. 금액은 자르지 않고 칸이 모자라면 글자만 줄인다(FitText, 웹도 같음. 「1,234,567원」) */
function AmountTileView({ tile }: { tile: NonNullable<ClosedRowView['tile']> }) {
  const face = tile.kind === 'lend' ? styles.amountLend : tile.kind === 'repay' ? styles.amountRepay : styles.amountNone;
  const label = tile.kind === 'lend' ? styles.amountLabelLend : tile.kind === 'repay' ? styles.amountLabelRepay : styles.amountLabelNone;
  return (
    <View style={[styles.amountTile, face]}>
      <Text style={[styles.amountLabel, label]}>{tile.label}</Text>
      <FitText style={[styles.amount, tile.kind === 'none' && styles.amountMuted]} boxStyle={styles.amountBox}>
        {tile.amount}
      </FitText>
    </View>
  );
}
