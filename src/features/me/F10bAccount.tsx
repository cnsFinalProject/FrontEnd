// F10b 계좌 관리, 피그마 1208 프론트 12.10 판 1649:140(화면 1649:143), 주인 탁유진
// s1 「1 지금 계좌」(지금 주계좌, 「약속 n건은 그대로, 다음 돈부터 새 계좌로 오가요」, 「주계좌 바꾸기」)
// → s2 「2 새 계좌」(본인 명의 후보, 「주계좌로 쓰기」) → a1 「주계좌를 바꿀까요?」 → 「바꾸기」 → F10a + 토스트 「주계좌를 바꿨어요」.
// 데이터: 내 정보(API-USR-19), 후보(API-USR-06 purpose=CHANGE), 바꾸기(API-USR-07, PIN 없음), 약속 건수(API-CTR-01 ACTIVE totalCount).
// 12-16 결정: 계좌 등록(금융결제원, 피그마 12.15 「s2 앞」, API-TR-11, 12)은 만들지 않고 후보는 서버 DB 에서 온다. a2 「계좌를 등록하지 못했어요」도 없다.
// 12.17 사용자 결정: 바꿀 수 있는 다른 계좌가 없으면 s2 에 안내 한 줄만(버튼 없음).
// 확인 창(a1)은 누를 때 고른 계좌를 그대로 잡는다. 그 계좌가 다시 읽은 후보에서 빠지면 창을 닫고 다시 고르게 한다.
// 상대에게는 알리지 않는다. 서명한 차용증에는 계좌가 없어서 주계좌를 바꿔도 문서는 그대로다.

import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { isApiError } from '@/api/client';
import { useContracts } from '@/api/contract';
import { useAccountCandidates, useMe, userKeys, useSetPrimaryAccount } from '@/api/user';
import { accountChangeNote } from '@/domain/me';
import type { AccountView, Me } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { colors } from '@/ui/theme';
import { toast } from '@/ui/toast';

import { A1ChangeAccount } from './F10bAccount.dialogs';
import { styles } from './F10bAccount.styles';
import { AccountCard } from './parts/AccountCard';
import { MePlate } from './parts/MePlate';

/** 후보가 바뀌어 고를 수 없게 된 계좌(서버가 목록을 다시 주면 다시 고른다) */
const STALE_CANDIDATE = new Set(['ACCOUNT_NOT_CANDIDATE', 'ACCOUNT_OWNER_MISMATCH']);
/** 응답을 못 받아 바뀌었는지 모르는 경우(서버에서는 바뀌었을 수 있다) */
const RESULT_UNKNOWN = new Set(['NETWORK_ERROR', 'TIMEOUT']);

export function F10bAccount() {
  const me = useMe();
  const active = useContracts('ACTIVE');
  const [choosing, setChoosing] = useState(false);
  const candidates = useAccountCandidates('CHANGE', choosing);
  const change = useSetPrimaryAccount();
  const [pickedRef, setPickedRef] = useState<string | null>(null);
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

  // F10a 로 돌아간다. 주소로 바로 열어 스택에 F10a 가 없으면 F10a 로 바꾼다(dismissTo)
  const backToMe = () => router.dismissTo('/(tabs)/me');

  const confirmChange = () => {
    if (!target || targetGone || unsure) return;
    const sent = target;
    change.mutate(
      { candidateId: sent.accountRef },
      {
        onSuccess: () => {
          setTarget(null);
          backToMe();
          toast('주계좌를 바꿨어요');
        },
        onError: (error) => {
          setTarget(null);
          const code = isApiError(error) ? error.code : undefined;
          // 응답만 못 받았으면 바뀌었을 수도 있다. 이 콜백은 다시 읽기가 끝난 뒤 불린다(useSetPrimaryAccount onSettled 가 기다림)
          if (code && RESULT_UNKNOWN.has(code)) {
            const now = queryClient.getQueryState<Me>(userKeys.me);
            if (!now || now.status === 'error') {
              setUnsure(true);
              toast('주계좌가 바뀌었는지 확인하지 못했어요', { sub: '지금 계좌를 다시 불러와 주세요' });
            } else if (now.data?.primaryAccount?.accountRef === sent.accountRef) {
              backToMe();
              toast('주계좌를 바꿨어요');
            } else toast('주계좌는 그대로예요', { sub: '지금 계좌를 다시 불러왔어요' });
          } else if (code && STALE_CANDIDATE.has(code)) toast('이 계좌로는 바꿀 수 없어요', { sub: '목록을 다시 불러왔어요' });
          else if (code === 'CONSENT_REQUIRED') toast('오픈뱅킹 동의를 다시 받아야 해요', { sub: '지금 주계좌는 그대로예요' });
          else toast('주계좌를 바꾸지 못했어요', { sub: '지금 주계좌는 그대로예요' });
        },
      },
    );
  };

  const current = me.data?.primaryAccount ?? null;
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
          <Button label="주계좌 바꾸기" disabled={!current} onPress={() => setChoosing(true)} />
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
                    <Text style={styles.messageText}>주계좌가 바뀌었는지 먼저 확인해 주세요</Text>
                    <Button kind="text" label="지금 계좌 다시 불러오기" busy={rechecking} onPress={recheck} />
                  </View>
                ) : null}
                <Button label="주계좌로 쓰기" disabled={unsure || change.isPending} onPress={() => setTarget(picked ?? null)} />
              </>
            )}
          </MePlate>
        ) : null}
      </View>
      <A1ChangeAccount
        visible={target !== null && !unsure && (!targetGone || change.isPending)}
        account={target ?? undefined}
        busy={change.isPending}
        onClose={() => setTarget(null)}
        onChange={confirmChange}
      />
    </Page>
  );
}
