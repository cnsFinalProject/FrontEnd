// F10b 계좌 관리, 피그마 1208 프론트 12.10 판 1649:140(화면 1649:143), 주인 탁유진
// s1 「1 지금 계좌」(지금 주계좌, 「약속 n건은 그대로, 다음 돈부터 새 계좌로 오가요」, 「주계좌 바꾸기」)
// → s2 「2 새 계좌」(본인 명의 후보, 「주계좌로 쓰기」) → a1 「주계좌를 바꿀까요?」 → 「바꾸기」 → F10a + 토스트 「주계좌를 바꿨어요」.
// 데이터: 내 정보(API-USR-19), 후보(API-USR-06 purpose=CHANGE), 바꾸기(API-USR-07, PIN 없음), 약속 건수(API-CTR-01 ACTIVE totalCount).
// 12-16 결정: 계좌 등록(금융결제원, 피그마 12.15 「s2 앞」, API-TR-11, 12)은 만들지 않고 후보는 서버 DB 에서 온다. a2 「계좌를 등록하지 못했어요」도 없다.
// 12.17 사용자 결정: 바꿀 수 있는 다른 계좌가 없으면 s2 에 안내 한 줄만(버튼 없음).
// 상대에게는 알리지 않는다. 서명한 차용증에는 계좌가 없어서 주계좌를 바꿔도 문서는 그대로다.

import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { isApiError } from '@/api/client';
import { useContracts } from '@/api/contract';
import { useAccountCandidates, useMe, useSetPrimaryAccount } from '@/api/user';
import { accountChangeNote } from '@/domain/me';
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

export function F10bAccount() {
  const me = useMe();
  const active = useContracts('ACTIVE');
  const [choosing, setChoosing] = useState(false);
  const candidates = useAccountCandidates('CHANGE', choosing);
  const change = useSetPrimaryAccount();
  const [pickedRef, setPickedRef] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const items = candidates.data?.items ?? [];
  // 고른 계좌가 목록에서 빠졌으면(다시 읽음) 첫 계좌
  const picked = items.find((account) => account.accountRef === pickedRef) ?? items[0];
  const holderName = me.data?.name ?? '';

  // F10a 로 돌아간다. 주소로 바로 열어 스택에 F10a 가 없으면 F10a 로 바꾼다(dismissTo)
  const backToMe = () => router.dismissTo('/(tabs)/me');

  const confirmChange = () => {
    if (!picked) return;
    change.mutate(
      { candidateId: picked.accountRef },
      {
        onSuccess: () => {
          setConfirmOpen(false);
          backToMe();
          toast('주계좌를 바꿨어요');
        },
        onError: (error) => {
          setConfirmOpen(false);
          const code = isApiError(error) ? error.code : undefined;
          if (code && STALE_CANDIDATE.has(code)) toast('이 계좌로는 바꿀 수 없어요', { sub: '목록을 다시 불러왔어요' });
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
                <Button label="주계좌로 쓰기" onPress={() => setConfirmOpen(true)} />
              </>
            )}
          </MePlate>
        ) : null}
      </View>
      <A1ChangeAccount
        visible={confirmOpen && Boolean(picked)}
        account={picked}
        busy={change.isPending}
        onClose={() => setConfirmOpen(false)}
        onChange={confirmChange}
      />
    </Page>
  );
}
