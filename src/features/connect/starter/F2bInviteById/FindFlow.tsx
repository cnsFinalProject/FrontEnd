// F2b s1 흐름: 찾기(API-CTR-11) → 확인 a2 → 초대 보내기(API-CTR-04) → 같은 주소의 s2, 주인 진성민
// 보내는 아이디는 칸의 글이 아니라 찾은 그 아이디. 찾는 중에 아이디를 고치면 앞 찾기를 버린다(hooks/inviteForm.ts).
// 보냈는지 모르면(시간 초과, 끊김, 5xx) 다시 보내지 않고 「홈에서 확인하기」. 그 창을 닫으면 찾기부터 다시 한다. 아이디와 이름은 주소에 넣지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';

import { useCreateJoin, useFindInvitee } from '@/api/connect';
import { contractKeys } from '@/api/contract';
import { useMe } from '@/api/user';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { Contract, PartyRole } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';

import { toastConnectError } from '../../shared/connectErrors';
import { CONNECT_STEPS } from '../../shared/connectSteps';
import { goRegisterAccount } from '../../shared/registerAccount';
import { FindDialog, type FindDialogKind } from './F2bInviteById.dialogs';
import { styles } from './F2bInviteById.styles';
import { applyFound, editInviteForm, type InviteForm, inviteFailure, normalizeLoginId } from './hooks/inviteForm';
import { S1FindById } from './S1FindById';

export function FindFlow({ role, again }: { role: PartyRole; again: number | undefined }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const find = useFindInvitee();
  const createJoin = useCreateJoin();
  const once = useSingleFlight();
  const navigateOnce = useNavigateOnce();

  // 다시 초대하기(a4, a5, F2e): 앞 계약 상세 캐시에서 아이디를 꺼내 채운다. 찾기와 a2 는 다시 거친다
  const [form, setForm] = useState<InviteForm>(() => ({
    text: (again === undefined ? undefined : queryClient.getQueryData<Contract>(contractKeys.detail(again))?.peer?.loginId) ?? '',
    found: null,
  }));
  const [dialog, setDialog] = useState<FindDialogKind | null>(null);
  /** a1, a2 를 연 때의 아이디. 닫혀도 비우지 않는다(닫히는 동안 글에서 먼저 빠지지 않게) */
  const [dialogId, setDialogId] = useState('');
  const openWith = (kind: 'a1' | 'a2', id: string) => {
    setDialogId(id);
    setDialog(kind);
  };
  const closeDialog = () => {
    // 보냈는지 모르는 채 바로 또 보내지 않게, 아이디 글은 남기고 찾기부터 다시
    if (dialog === 'unknown') setForm((current) => ({ ...current, found: null }));
    setDialog(null);
  };

  // 찾는 중인 아이디(같은 순간 두 번 누르기 막기, 그리기를 기다리지 않음)
  const findingId = useRef<string | null>(null);
  const onChangeText = (text: string) => {
    if (findingId.current !== null && findingId.current !== normalizeLoginId(text)) {
      // 앞 찾기의 결과와 실패 알림창을 모두 버린다(reset 뒤에는 mutate 콜백이 불리지 않음)
      findingId.current = null;
      find.reset();
    }
    setForm((current) => editInviteForm(current, text));
  };

  const loginId = normalizeLoginId(form.text);
  const onFind = () => {
    if (!loginId || findingId.current === loginId) return;
    findingId.current = loginId;
    // 찾은 사람이 키보드에 가리지 않게
    Keyboard.dismiss();
    setForm((current) => ({ ...current, found: null }));
    find.mutate(loginId, {
      onSuccess: (invitee) => setForm((current) => applyFound(current, loginId, invitee)),
      onError: (error) => {
        const failure = inviteFailure(error);
        if (failure === 'notFound') openWith('a1', loginId);
        else if (failure === 'self') setDialog('a1b');
        else toastConnectError(error);
      },
      onSettled: () => {
        findingId.current = null;
      },
    });
  };

  const onAsk = () => {
    if (!form.found) return;
    // 내 정보를 못 불러왔으면 그대로 진행하고 서버가 판단한다(403 → a0)
    if (me.data !== undefined && me.data.primaryAccount === null) setDialog('a0');
    else openWith('a2', form.found.loginId);
  };

  const onSend = () => {
    if (dialog !== 'a2') return;
    const inviteeLoginId = dialogId;
    once((done) =>
      createJoin.mutate(
        { method: 'INVITE', myRole: role, inviteeLoginId },
        {
          onSuccess: (join) => {
            closeDialog();
            // replace: 뒤로를 눌러 찾기 화면으로 돌아가 또 보내지 않게
            navigateOnce(() => router.replace({ pathname: '/connect/invite', params: { contractId: String(join.contractId) } }));
          },
          onError: (error) => {
            const failure = inviteFailure(error);
            if (failure === 'notFound') {
              setForm((current) => ({ ...current, found: null }));
              openWith('a1', inviteeLoginId);
            } else if (failure === 'self') setDialog('a1b');
            else if (failure === 'noAccount') setDialog('a0');
            else if (failure === 'unknown') setDialog('unknown');
            else {
              closeDialog();
              toastConnectError(error);
            }
          },
          onSettled: done,
        },
      ),
    );
  };

  /** 「홈에서 확인하기」: 홈의 목록과 금액 요약을 새로 읽고 간다(홈은 둘 다 읽어야 카드를 바꾼다). 하나라도 못 읽으면 옛 카드라고 알린다(초대가 없는 줄 알고 또 보내지 않게) */
  const checkAtHome = () =>
    navigateOnce(() => {
      closeDialog();
      const active = { queryKey: contractKeys.all, type: 'active' } as const;
      void queryClient.invalidateQueries({ queryKey: contractKeys.all }).then(() => {
        if (queryClient.getQueryCache().findAll(active).some((query) => query.state.status === 'error')) {
          toast('새로 불러오지 못했어요', { sub: '잠시 뒤 다시 당겨 주세요' });
        }
      });
      router.dismissTo('/(tabs)/home');
    });

  // 새로고침으로 바로 열었으면 돌아갈 화면이 없어 방식 고르기로(막다른 화면 막기)
  const onBack = () => navigateOnce(() => (router.canGoBack() ? router.back() : router.replace('/connect')));

  return (
    <Page
      title="비대면 계약, 아이디로 초대"
      progress={<StepProgress steps={CONNECT_STEPS} current={0} />}
      onBack={onBack}
      footer={<Button label="초대 보내기" onPress={onAsk} disabled={!form.found} />}
    >
      <View style={styles.body}>
        <BubbleHeader
          otter="peek"
          lead={{ kind: 'note', text: role === 'LENDER' ? '빌려주는 사람 화면' : '빌리는 사람 화면' }}
          title={'누구에게 초대를\n보낼까요?'}
        />
        <S1FindById text={form.text} onChangeText={onChangeText} onFind={onFind} canFind={loginId !== ''} finding={find.isPending} found={form.found} />
      </View>

      <FindDialog
        kind={dialog}
        loginId={dialogId}
        sending={createJoin.isPending}
        onClose={closeDialog}
        onSend={onSend}
        onHome={checkAtHome}
        onRegister={() => {
          closeDialog();
          navigateOnce(() => goRegisterAccount(me.data));
        }}
      />
    </Page>
  );
}
