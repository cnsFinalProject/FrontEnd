// 예외 상태 스위치 패널 · 주인: 진성민
// app/_layout.tsx 가 개발 모드(__DEV__)에서만 그린다. 공통 UI 부품이 나오기 전이라 기본 RN 부품만 쓴다.
// 스위치를 바꾸면 모든 쿼리를 무효화해 열린 화면이 목업을 바로 다시 불러온다.
// 「연결 목업 처음으로」는 실제 시계로 3분이 지나 끝난 연결 목업(받은 초대 7001 포함)을 앱을 다시 켜지 않고 처음 상태로 되돌린다.
// 받거나 거절한 초대 표시(src/api/connectRefresh.ts)도 함께 지워, 같은 초대를 다시 열고 받아 볼 수 있다.
// 연결에서 협상 목업으로 옮겨 간 계약도 함께 지운다(연결 번호를 다시 쓰므로, 시작 번호 3001~ 은 그대로).
// 「상대 한 단계(연결)」는 가장 최근에 만든 연결 목업에서 상대가 할 일을 한 단계 한다(F2a: 찍음 → 맞아요 → 조건 보냄).
// 실제 API 에는 없는 개발용이다. 끝나면 계약 쿼리를 다시 읽어 열린 화면이 바로 바뀐다.
// 「상대 한 단계(협상)」과 그 아래 작은 버튼(합의, 거절, 거둠, 24시간)은 지금 보는(없으면 마지막으로 연) 협상 화면의 계약에서 상대가 할 일을 한다
// (src/api/mock/fixtures/negotiate.ts simulateNegotiatePeer). 그 아래 줄(그만둠, 다시 협상, 새 합의, 서명)은 서명 단계(F4) 상대가 할 일이다(sign.ts simulateSignPeer).
// 다음 두 줄(취소 요청, 거둠, 동의, 거절 / 보내기, 24시간, 도착, 반환)은 송금 단계(F4f, F4i) 상대와 은행이 할 일이다(fund.ts simulateFundPeer).
// 「협상 목업 처음으로」는 협상 목업과 시작 번호(3001~, 서명 4001~, 송금 4021~, 돈 받기 4041~)를 처음으로 되돌린다.

import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isApiError, USE_MOCK } from '@/api/client';
import { clearHandledInvites } from '@/api/connectRefresh';
import { contractKeys, parseContractId } from '@/api/contract';
import { latestConnectId, simulatePeer } from '@/api/mock/fixtures/connect';
import { resetFundMock, simulateFundPeer, type PeerFundAction } from '@/api/mock/fixtures/fund';
import { latestNegotiateId, resetConnectAndAdopted, resetNegotiateMock, simulateNegotiatePeer, type PeerNegotiateAction } from '@/api/mock/fixtures/negotiate';
import { simulateSignPeer, type PeerSignAction } from '@/api/mock/fixtures/sign';
import { fundKeys } from '@/api/fund';
import { signKeys } from '@/api/sign';
import { clearFundAttempts } from '@/store/fundAttempts';
import { DEV_FLAG_LABELS, getDevFlags, useDevState, type DevFlag } from '@/store/devState';
import { colors, fonts, radius, typography } from '@/ui/theme';
import { toast } from '@/ui/toast';

const FLAGS = Object.keys(DEV_FLAG_LABELS) as DevFlag[];

/** 협상 상대가 하는 일(작은 버튼). auto 는 「상대 한 단계(협상)」 */
const NEGOTIATE_ACTIONS: { action: Exclude<PeerNegotiateAction, 'auto'>; label: string }[] = [
  { action: 'agree', label: '합의' },
  { action: 'reject', label: '거절' },
  { action: 'withdraw', label: '거둠' },
  { action: 'expire', label: '24시간' },
];

/** 서명 단계 상대가 하는 일(작은 버튼) */
const SIGN_ACTIONS: { action: PeerSignAction; label: string }[] = [
  { action: 'quit', label: '그만둠' },
  { action: 'reopen', label: '다시 협상' },
  { action: 'reagree', label: '새 합의' },
  { action: 'sign', label: '서명' },
];

/** 송금 단계(F4f, F4i) 상대와 은행이 하는 일(작은 버튼). 두 줄로 나눠 그린다 */
const FUND_ACTIONS: { action: PeerFundAction; label: string }[][] = [
  [
    { action: 'ask', label: '취소 요청' },
    { action: 'withdraw', label: '거둠' },
    { action: 'agree', label: '동의' },
    { action: 'reject', label: '거절' },
  ],
  [
    { action: 'send', label: '보내기' },
    { action: 'expire', label: '24시간' },
    { action: 'arrive', label: '도착' },
    { action: 'return', label: '반환' },
  ],
];

export function DevStatePanel() {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const state = useDevState();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const activeCount = FLAGS.filter((flag) => state[flag]).length;

  const toggle = (flag: DevFlag) => {
    state.toggle(flag);
    void queryClient.invalidateQueries();
  };
  const reset = () => {
    state.reset();
    void queryClient.invalidateQueries();
  };
  const stepPeer = () => {
    const contractId = latestConnectId();
    if (contractId === null) {
      toast('지금은 상대가 할 일이 없어요', { sub: '먼저 연결을 시작해 주세요' });
      return;
    }
    try {
      simulatePeer(contractId, getDevFlags());
    } catch (error) {
      const code = isApiError(error) ? error.code : undefined;
      if (code === 'JOIN_EXPIRED') toast('QR 값이 30초를 넘겼어요', { sub: '새 QR이 뜬 뒤 다시 눌러 주세요' });
      else if (code === 'INVALID_STATE') toast('지금은 상대가 할 일이 없어요');
      else toast('상대 한 단계를 하지 못했어요', { sub: code });
      return;
    }
    void queryClient.invalidateQueries({ queryKey: contractKeys.all });
  };
  /** 지금 보는 약속(주소의 번호). 캐시로 돌아온 화면은 목업을 다시 읽지 않아, 마지막으로 읽은 번호가 다른 약속일 수 있다 */
  const runPeer = (simulate: (contractId: number) => unknown) => {
    const contractId = parseContractId(/^\/contract\/(\d+)\/(negotiate|sign|fund)/.exec(pathname)?.[1]) ?? latestNegotiateId();
    if (contractId === null) {
      toast('지금은 상대가 할 일이 없어요', { sub: '먼저 협상이나 서명 화면을 열어 주세요' });
      return;
    }
    try {
      simulate(contractId);
    } catch (error) {
      const code = isApiError(error) ? error.code : undefined;
      if (code === 'INVALID_STATE') toast('지금은 상대가 할 일이 없어요');
      else toast('상대 한 단계를 하지 못했어요', { sub: code });
      return;
    }
    void queryClient.invalidateQueries();
  };
  const stepNegotiate = (action: PeerNegotiateAction) => runPeer((contractId) => simulateNegotiatePeer(contractId, action, getDevFlags()));
  const stepSign = (action: PeerSignAction) => runPeer((contractId) => simulateSignPeer(contractId, action, getDevFlags()));
  const stepFund = (action: PeerFundAction) => runPeer((contractId) => simulateFundPeer(contractId, action, getDevFlags()));
  const resetNegotiate = () => {
    resetNegotiateMock();
    resetFundMock();
    // 실제 API 에 붙은 개발 빌드에서는 진짜 송금의 시도 기억과 잠금이라 지우지 않는다
    if (USE_MOCK) clearFundAttempts();
    queryClient.removeQueries({ queryKey: signKeys.all });
    queryClient.removeQueries({ queryKey: fundKeys.all });
    void queryClient.invalidateQueries();
  };
  const resetConnect = () => {
    resetConnectAndAdopted();
    clearHandledInvites(queryClient);
    void queryClient.invalidateQueries();
  };

  // 아래 여백(72) + DEV 버튼(32) + 간격(8)과 위쪽 안전 영역·여백(12)을 뺀 높이까지만 패널을 키운다
  const bottomOffset = insets.bottom + 72;
  const panelMaxHeight = Math.max(160, windowHeight - insets.top - bottomOffset - 32 - 8 - 12);

  return (
    <View pointerEvents="box-none" style={[styles.root, { bottom: bottomOffset, right: insets.right + 12 }]}>
      {open && (
        <View style={[styles.panel, { maxHeight: panelMaxHeight }]}>
          <Text style={styles.title}>예외 상태 (개발용)</Text>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {FLAGS.map((flag) => (
              <View key={flag} style={styles.row}>
                <Text style={styles.label}>{DEV_FLAG_LABELS[flag]}</Text>
                <Switch
                  value={state[flag]}
                  onValueChange={() => toggle(flag)}
                  trackColor={{ true: colors.khaki, false: colors.line }}
                  accessibilityLabel={DEV_FLAG_LABELS[flag]}
                />
              </View>
            ))}
          </ScrollView>
          <Pressable onPress={stepPeer} style={styles.reset} accessibilityRole="button">
            <Text style={styles.resetText}>상대 한 단계(연결)</Text>
          </Pressable>
          <Pressable onPress={resetConnect} style={styles.reset} accessibilityRole="button">
            <Text style={styles.resetText}>연결 목업 처음으로</Text>
          </Pressable>
          <Pressable onPress={() => stepNegotiate('auto')} style={styles.reset} accessibilityRole="button">
            <Text style={styles.resetText}>상대 한 단계(협상)</Text>
          </Pressable>
          <View style={styles.actions}>
            {NEGOTIATE_ACTIONS.map(({ action, label }) => (
              <Pressable
                key={action}
                onPress={() => stepNegotiate(action)}
                style={styles.action}
                accessibilityRole="button"
                accessibilityLabel={`협상 상대 ${label}`}
              >
                <Text style={styles.resetText}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.actions}>
            {SIGN_ACTIONS.map(({ action, label }) => (
              <Pressable key={action} onPress={() => stepSign(action)} style={styles.action} accessibilityRole="button" accessibilityLabel={`서명 상대 ${label}`}>
                <Text style={styles.resetText}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {FUND_ACTIONS.map((line, index) => (
            <View key={index} style={styles.actions}>
              {line.map(({ action, label }) => (
                <Pressable key={action} onPress={() => stepFund(action)} style={styles.action} accessibilityRole="button" accessibilityLabel={`송금 ${label}`}>
                  <Text style={styles.resetText}>{label}</Text>
                </Pressable>
              ))}
            </View>
          ))}
          <Pressable onPress={resetNegotiate} style={styles.reset} accessibilityRole="button">
            <Text style={styles.resetText}>협상 목업 처음으로</Text>
          </Pressable>
          <Pressable onPress={reset} style={styles.reset} accessibilityRole="button">
            <Text style={styles.resetText}>모두 끄기</Text>
          </Pressable>
        </View>
      )}
      <Pressable
        onPress={() => setOpen((value) => !value)}
        style={[styles.fab, activeCount > 0 && styles.fabActive]}
        accessibilityRole="button"
        accessibilityLabel="예외 상태 스위치 열기"
      >
        <Text style={styles.fabText}>{activeCount > 0 ? `DEV ${activeCount}` : 'DEV'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', alignItems: 'flex-end', gap: 8 },
  panel: {
    width: 220,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  list: { flexGrow: 0, flexShrink: 1 },
  listContent: { gap: 4 },
  title: { ...typography.section, color: colors.inkStrong, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  label: { ...typography.caption, color: colors.ink },
  reset: { marginTop: 6, alignSelf: 'flex-end', paddingVertical: 4, paddingHorizontal: 8 },
  resetText: { ...typography.buttonText, color: colors.muted },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 2 },
  action: { paddingVertical: 4, paddingHorizontal: 6 },
  fab: {
    minWidth: 44,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    opacity: 0.85,
  },
  fabActive: { backgroundColor: colors.danger, opacity: 1 },
  fabText: { fontFamily: fonts.bold, fontSize: 12, color: colors.surface },
});
