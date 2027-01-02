// F10b 계좌 관리, 피그마 1208 프론트 12.10 판 1649:140(화면 1649:143), 주인 탁유진
// s1 「1 지금 계좌」(지금 주계좌, 「약속 n건은 그대로, 다음 돈부터 새 계좌로 오가요」, 「주계좌 바꾸기」)
// → 계좌 등록(API-TR-11 purpose=CHANGE, 실패면 a2 「계좌를 등록하지 못했어요」 뒤 s1 그대로)
// → s2 「2 새 계좌」(본인 명의 후보, 「주계좌로 쓰기」) → a1 「주계좌를 바꿀까요?」 → 「바꾸기」 → F10a(a0 에서 열었으면 그 화면) + 토스트 「주계좌를 바꿨어요」.
// 데이터: 내 정보(API-USR-19), 계좌 등록(API-TR-11 CHANGE), 후보(API-USR-06 purpose=CHANGE), 바꾸기(API-USR-07, PIN 없음), 약속 건수(API-CTR-01 ACTIVE totalCount).
// 명세 v0.6.35(12-18, 백엔드 요청): 순서는 TR-11(CHANGE) → USR-06(CHANGE) → USR-07. 새 계좌는 등록이 끝나야 후보에 생긴다(12-16 「등록 없음」 결정을 바꿈).
// TR-11 응답의 authorizeUrl 이 null 이면(MOCK) 바로 s2, 있으면(TESTBED) 금융결제원 화면을 열고 API-TR-12 결과를 받는 자리(lib/testbedRegistration, P7 에서 채움).
// 실패 나누기(백엔드 답 12-18): 503, 500, 네트워크, 시간 초과, 결과 FAILED, TESTBED 인데 authorizeUrl 없음 → a2(피그마 2194:624). 401 → 로그인. 금융결제원 화면을 그냥 닫으면 알림창 없이 그 자리.
// 보낸 뒤 세션이 바뀌었으면(로그아웃, 다른 계정 로그인) 그 결과로 화면을 바꾸지 않는다(PR #39 코드레빗).
// 12.17 사용자 결정: 바꿀 수 있는 다른 계좌가 없으면 s2 에 안내 한 줄만(버튼 없음).
// 확인 창(a1)은 누를 때 고른 계좌를 그대로 잡는다. 그 계좌가 다시 읽은 후보에서 빠지면 창을 닫고 다시 고르게 한다.
// 상대에게는 알리지 않는다. 서명한 차용증에는 계좌가 없어서 주계좌를 바꿔도 문서는 그대로다.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { useRegisterAccount } from '@/api/account';
import { isApiError } from '@/api/client';
import { useContracts } from '@/api/contract';
import { useAccountCandidates, useMe, userKeys, useSetPrimaryAccount } from '@/api/user';
import { accountChangeNote, registerBroken, registerFailure } from '@/domain/me';
import { sessionGeneration } from '@/lib/session';
import { returnToLogin } from '@/lib/sessionEnd';
import { openTestbedRegistration } from '@/lib/testbedRegistration';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { AccountView, Me } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { colors } from '@/ui/theme';
import { toast } from '@/ui/toast';

import { A1ChangeAccount, A2RegisterFailed } from './F10bAccount.dialogs';
import { styles } from './F10bAccount.styles';
import { endRegisterSession } from './hooks/registerSession';
import { useLeaveAccount } from './hooks/useLeaveAccount';
import { AccountCard } from './parts/AccountCard';
import { MePlate } from './parts/MePlate';

/** 후보가 바뀌어 고를 수 없게 된 계좌(서버가 목록을 다시 주면 다시 고른다) */
const STALE_CANDIDATE = new Set(['ACCOUNT_NOT_CANDIDATE', 'ACCOUNT_OWNER_MISMATCH']);
/** 응답을 못 받아 바뀌었는지 모르는 경우(서버에서는 바뀌었을 수 있다) */
const RESULT_UNKNOWN = new Set(['NETWORK_ERROR', 'TIMEOUT']);

/** toOpener: 주계좌 없음 a0(F2a, F2b, F2c, F4f)에서 열었는지. 마치면 그 화면으로 돌아간다 */
export function F10bAccount({ toOpener = false }: { toOpener?: boolean }) {
  const me = useMe();
  const active = useContracts('ACTIVE');
  const [choosing, setChoosing] = useState(false);
  const candidates = useAccountCandidates('CHANGE', choosing);
  const change = useSetPrimaryAccount();
  const register = useRegisterAccount();
  const once = useSingleFlight();
  /** 등록 요청부터 금융결제원 화면이 닫힐 때까지(로그인이 풀렸으면 이동까지) 참(버튼 busy, 잠금과 같은 기간) */
  const [registering, setRegistering] = useState(false);
  /** a2 계좌 등록 실패 창 */
  const [registerFailed, setRegisterFailed] = useState(false);
  const [pickedRef, setPickedRef] = useState<string | null>(null);
  /** 확인 창을 연 때 쓰던 주계좌가 없었는지(처음 등록). 등록 중 내 정보에 새 주계좌가 들어와도 창과 결과 글이 바꾸기로 뒤집히지 않게 잡아 둔다 */
  const [first, setFirst] = useState(false);
  /** 확인 창에 띄운 계좌. 창을 연 순간의 계좌를 잡아 두고, 바꾸기도 이 계좌로 보낸다 */
  const [target, setTarget] = useState<AccountView | null>(null);

  const items = candidates.data?.items ?? [];
  // 라디오 표시: 고른 계좌가 목록에서 빠졌으면(다시 읽음) 첫 계좌
  const picked = items.find((account) => account.accountRef === pickedRef) ?? items[0];

  // 확인 창을 연 사이에 그 계좌가 후보에서 빠지면 잡아 둔 계좌를 지워 창을 닫고 다시 고르게 한다(다른 계좌로 몰래 바꾸지 않고,
  // 그 계좌가 목록에 다시 생겨도 창이 저절로 열리지 않게). 바꾸기 요청이 도는 중이면 그 결과를 기다린다.
  // 그리는 중에 상태를 맞춘다(React 문서 「이전 렌더의 정보 저장」 방식, 효과 안 setState 를 피함)
  const targetGone = target !== null && candidates.isSuccess && !items.some((account) => account.accountRef === target.accountRef);
  const [lostCount, setLostCount] = useState(0);
  if (targetGone && !change.isPending) {
    setTarget(null);
    setLostCount((count) => count + 1);
  }
  useEffect(() => {
    if (lostCount > 0) toast('고른 계좌를 지금은 쓸 수 없어요', { sub: '새 계좌를 다시 골라 주세요' });
  }, [lostCount]);

  // 응답을 못 받았고 지금 계좌 다시 읽기도 실패하면, 바뀌었는지 모르므로 다시 읽을 때까지 바꾸기를 막는다(AGENTS.md 4)
  const queryClient = useQueryClient();
  const [unsure, setUnsure] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const recheck = () => {
    setRechecking(true);
    void Promise.all([me.refetch(), candidates.refetch()]).then(([meResult, candidateResult]) => {
      setRechecking(false);
      if (meResult.isError || candidateResult.isError) toast('지금 계좌를 확인하지 못했어요', { sub: '잠시 뒤 다시 불러와 주세요' });
      else setUnsure(false);
    });
  };
  const holderName = me.data?.name ?? '';

  const leave = useLeaveAccount(toOpener);

  const openConfirm = () => {
    setFirst(!me.data?.primaryAccount);
    setTarget(picked ?? null);
  };

  const confirmChange = () => {
    if (!target || targetGone || unsure) return;
    const sent = target;
    change.mutate(
      { candidateId: sent.accountRef },
      {
        onSuccess: () => {
          setTarget(null);
          leave();
          toast(first ? '주계좌를 등록했어요' : '주계좌를 바꿨어요');
        },
        onError: (error) => {
          setTarget(null);
          const code = isApiError(error) ? error.code : undefined;
          // 응답만 못 받았으면 바뀌었을 수도 있다. 이 콜백은 다시 읽기가 끝난 뒤 불린다(useSetPrimaryAccount onSettled 가 기다림)
          if (code && RESULT_UNKNOWN.has(code)) {
            const now = queryClient.getQueryState<Me>(userKeys.me);
            if (!now || now.status === 'error') {
              setUnsure(true);
              toast(first ? '주계좌가 등록됐는지 확인하지 못했어요' : '주계좌가 바뀌었는지 확인하지 못했어요', { sub: '지금 계좌를 다시 불러와 주세요' });
            } else if (now.data?.primaryAccount?.accountRef === sent.accountRef) {
              leave();
              toast(first ? '주계좌를 등록했어요' : '주계좌를 바꿨어요');
            } else if (first) toast('주계좌를 등록하지 못했어요', { sub: '잠시 뒤 다시 해 주세요' });
            else toast('주계좌는 그대로예요', { sub: '지금 계좌를 다시 불러왔어요' });
          } else if (code && STALE_CANDIDATE.has(code)) toast(first ? '이 계좌는 등록할 수 없어요' : '이 계좌로는 바꿀 수 없어요', { sub: '목록을 다시 불러왔어요' });
          else if (code === 'CONSENT_REQUIRED') toast('오픈뱅킹 동의를 다시 받아야 해요', { sub: first ? '동의한 뒤 다시 등록해 주세요' : '지금 주계좌는 그대로예요' });
          else if (first) toast('주계좌를 등록하지 못했어요', { sub: '잠시 뒤 다시 해 주세요' });
          else toast('주계좌를 바꾸지 못했어요', { sub: '지금 주계좌는 그대로예요' });
        },
      },
    );
  };

  /** 등록이 끝나면 후보를 새로 읽어 s2 를 연다. 전에 읽은 목록은 비워서(resetQueries) 다 읽을 때까지 불러오는 중으로 보인다 */
  const openCandidates = () => {
    void queryClient.resetQueries({ queryKey: userKeys.candidates('CHANGE') });
    setChoosing(true);
  };

  /**
   * 등록이 401, SESSION_REPLACED 로 끝남. 보낸 세션이면 토큰을 지우고 로그인으로 간다(기기 저장소에서 못 지워도 간다).
   * 그사이 로그아웃이나 다른 계정 로그인이면 그 세션은 이미 제 화면에 있으므로 화면, 토큰, 불러온 값을 건드리지 않는다(hooks/registerSession).
   * 이동까지 끝나야 돌아온다. 그동안 버튼 잠금이 풀리지 않아 등록을 다시 보내지 않는다(PR #39 코드레빗). 공통 처리로 모으는 일은 이슈로 따로
   */
  const leaveSession = async (sentIn: number, replaced: boolean) => {
    const end = await endRegisterSession(sentIn);
    if (end === 'stay') return;
    returnToLogin({ replaced });
  };

  /** 계좌 등록 실패(백엔드 답 12-18): 로그인이 풀렸으면 로그인으로, 그 밖에는 a2. sentIn 은 등록을 보낸 때의 세션 차례 번호 */
  const onRegisterError = async (error: unknown, sentIn: number) => {
    const code = isApiError(error) ? error.code : undefined;
    const kind = registerFailure(code, isApiError(error) ? error.status : undefined);
    // 그사이 로그아웃이나 다른 계정 로그인: 이전 세션의 실패로 지금 화면을 바꾸지 않는다(로그인으로 보내지도, a2 를 띄우지도 않음)
    if (sessionGeneration() !== sentIn) return;
    if (kind === 'login' || kind === 'replaced') return leaveSession(sentIn, kind === 'replaced');
    // 400 은 앱이 잘못 보낸 것이라 코드만 남긴다(오류 전문과 개인정보는 남기지 않음, AGENTS.md)
    if (kind === 'a2Bug') console.warn('[F10b] 계좌 등록 요청이 잘못됨', code);
    // SIGNUP_EXPIRED 는 가입 중(PENDING)에만 와서 F10b(ACTIVE)에는 오지 않는다. 오면 a2 로 둔다
    setRegisterFailed(true);
  };

  // 「주계좌 바꾸기」: 계좌 등록(API-TR-11 CHANGE)부터. 두 번 눌러도 한 번만 보낸다(서버도 몇 번 불러도 같은 결과)
  const startChange = () =>
    once((done) => {
      const sentIn = sessionGeneration();
      setRegisterFailed(false);
      // s2 를 이미 열었으면 접고 다시 등록한다(옛 목록을 누르지 않게, 실패하면 s1 에 머물게)
      setChoosing(false);
      setPickedRef(null);
      setRegistering(true);
      // 테스트베드 화면이 닫힐 때까지 잠가 둔다(그 사이 다시 눌러도 보내지 않음)
      void register
        .mutateAsync({ purpose: 'CHANGE' })
        .then(async (result) => {
          // 그사이 로그아웃이나 다른 계정 로그인: 이전 세션의 결과로 지금 세션의 후보 목록을 비우거나 화면을 바꾸지 않는다(PR #39 코드레빗)
          if (sessionGeneration() !== sentIn) return;
          // TESTBED 인데 authorizeUrl 이 비었으면 서버 문제라 a2
          if (registerBroken(result)) return setRegisterFailed(true);
          // MOCK: registered=true, 금융결제원 화면 없이 바로 s2
          if (!result.authorizeUrl) return openCandidates();
          // TESTBED: 금융결제원 화면 → API-TR-12 → 딥링크 결과. 성공이면 s2, 실패면 a2, 그냥 닫으면 그 자리
          const outcome = await openTestbedRegistration(result, '모의 은행에서만 바꿀 수 있어요');
          if (sessionGeneration() !== sentIn) return;
          if (outcome === 'SUCCESS') openCandidates();
          else if (outcome === 'FAILED') setRegisterFailed(true);
        })
        // 요청 실패와 금융결제원 화면을 여는 중 난 오류를 같이 받는다. 로그인으로 가는 경우 이동까지 기다린다
        .catch((error: unknown) => onRegisterError(error, sentIn))
        .finally(() => {
          setRegistering(false);
          done();
        });
    });

  const current = me.data?.primaryAccount ?? null;
  // 등록 뒤 새 계좌 목록을 다 읽을 때까지도 잠근다. 그 사이 다시 누르면 등록을 또 보내고 s2 를 접기 때문(PR #39 코드레빗)
  const loadingCandidates = choosing && (candidates.isPending || candidates.isFetching);
  return (
    <Page title="계좌 관리">
      <View style={styles.head}>
        <BubbleHeader otter="document" lead={{ kind: 'note', text: '내 정보' }} title={'돈이 오가는 주계좌를\n바꿀 수 있어요'} />
      </View>
      <View style={styles.plates}>
        <MePlate title="지금 계좌" index={1}>
          {current ? (
            <AccountCard account={current} holderName={holderName} />
          ) : me.isPending ? (
            <ActivityIndicator color={colors.action} accessibilityLabel="지금 계좌를 불러오는 중" style={styles.loading} />
          ) : (
            <View style={styles.message}>
              <Text style={styles.messageText}>{me.isError ? '지금 계좌를 불러오지 못했어요' : '아직 주계좌가 없어요'}</Text>
              {me.isError ? <Button kind="text" label="다시 불러오기" onPress={() => void me.refetch()} /> : null}
            </View>
          )}
          <Text style={styles.note}>{accountChangeNote(active.data?.totalCount)}</Text>
          {/* 주계좌가 없는 회원(a0 에서 옴: F2a, F2b, F2c, F4f)도 같은 순서로 등록한다 */}
          <Button label={me.data && !current ? '주계좌 등록하기' : '주계좌 바꾸기'} disabled={!me.data} busy={registering || loadingCandidates} onPress={startChange} />
        </MePlate>

        {choosing ? (
          <MePlate title="새 계좌" index={2}>
            <Text style={styles.note}>본인 명의 계좌만 쓸 수 있어요</Text>
            {candidates.isPending ? (
              <ActivityIndicator color={colors.action} accessibilityLabel="새 계좌를 불러오는 중" style={styles.loading} />
            ) : candidates.isError ? (
              <View style={styles.message}>
                <Text style={styles.messageText}>계좌 목록을 불러오지 못했어요</Text>
                <Button kind="text" label="다시 불러오기" onPress={() => void candidates.refetch()} />
              </View>
            ) : items.length === 0 ? (
              <View style={styles.message}>
                <Text style={styles.messageText}>바꿀 수 있는 다른 본인 계좌가 없어요</Text>
              </View>
            ) : (
              <>
                <View style={styles.choices} accessibilityRole="radiogroup">
                  {items.map((account) => (
                    <AccountCard
                      key={account.accountRef}
                      account={account}
                      holderName={holderName}
                      picked={account.accountRef === picked?.accountRef}
                      onPress={items.length > 1 ? () => setPickedRef(account.accountRef) : undefined}
                    />
                  ))}
                </View>
                {unsure ? (
                  <View style={styles.message}>
                    <Text style={styles.messageText}>{first ? '주계좌가 등록됐는지 먼저 확인해 주세요' : '주계좌가 바뀌었는지 먼저 확인해 주세요'}</Text>
                    <Button kind="text" label="지금 계좌 다시 불러오기" busy={rechecking} onPress={recheck} />
                  </View>
                ) : null}
                <Button label="주계좌로 쓰기" disabled={unsure || change.isPending} onPress={openConfirm} />
              </>
            )}
          </MePlate>
        ) : null}
      </View>
      <A1ChangeAccount
        visible={target !== null && !unsure && (!targetGone || change.isPending)}
        account={target ?? undefined}
        first={first}
        busy={change.isPending}
        onClose={() => setTarget(null)}
        onChange={confirmChange}
      />
      <A2RegisterFailed visible={registerFailed} busy={registering} onRetry={startChange} onClose={() => setRegisterFailed(false)} />
    </Page>
  );
}
