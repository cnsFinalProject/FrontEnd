// 7m 묶음 조정 요청 받기, 피그마 1208 프론트 1258:13851(12.16), 빌려준 사람 화면, 주인 탁유진(18번)
// 끝난 뒤와 끝난 까닭을 읽는 동안에는 마지막으로 그린 구역을 버튼만 끈 채 뒤에 둔다.
// 받은 요청(s1) → 수락(a1) → 새 차용증 서명(s4, s4b, s4c) → 서명함(s1 변형), 또는 거절(s2, a3). 구역은 서버 상태로만 고른다(domain receivedView).
// 끝난 요청은 a5(답 기한), a8(그 밖, 누구 때문인지와 까닭은 말하지 않음)로 알리고 약속 상세로 보낸다. 모두 바뀌었으면 완료 화면 7d(change/shared/R7dChanged, 7b 와 같음).
// 다른 분의 이름, 수, 답은 읽지도 보이지도 않는다. 주소는 /contract/[id]/change/review, 이 화면을 고르는 곳은 change/shared/ReceivedChangeRoute.

import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { rejectBody, shownDialog, type ReceivedDialog } from '@/domain/bundleReceived';
import { R7dChanged } from '@/features/change/shared/R7dChanged';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { ChangeRequest, Contract } from '@/types';

import { useChangeSign } from './hooks/useChangeSign';
import { useReceivedAnswer } from './hooks/useReceivedAnswer';
import { useReceivedData } from './hooks/useReceivedData';
import { ReceivedDialogs, type ShownDialog } from './R7mBundleReceived.dialogs';
import { S1Request } from './S1Request';
import { S1Signed } from './S1Signed';
import { S2RejectSheet, type RejectDraft } from './S2RejectSheet';
import { SignNewPaper } from './SignNewPaper';

type Props = {
  contractId: number;
  /** 이 화면을 고를 때 읽은 약속과 요청. 뒤에는 이 화면이 스스로 다시 읽는다 */
  detail: Contract;
  change: ChangeRequest;
};

const EMPTY_DRAFT: RejectDraft = { reason: null, message: '' };

export function R7mBundleReceived({ contractId, detail, change }: Props) {
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const data = useReceivedData(contractId, detail, change);
  const { view, section, closed, missing, call } = data;
  const [opened, setOpened] = useState<ReceivedDialog | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);

  // 거절을 쓰는 사이 다른 기기에서 수락함: 시트를 닫아, 수락을 취소하고 돌아왔을 때 저절로 열리지 않게
  if (sheetOpen && section !== 'respond') setSheetOpen(false);

  /** 약속 상세로. 이미 아래에 열려 있으면 거기로 돌아간다 */
  const leave = useCallback(() => go(() => router.dismissTo({ pathname: '/contract/[id]', params: { id: String(contractId) } })), [contractId, go]);
  const back = useCallback(() => {
    if (router.canGoBack()) go(() => router.back());
    else leave();
  }, [go, leave]);
  const home = useCallback(() => go(goHome), [go]);

  const sign = useChangeSign(data, setOpened);
  const answer = useReceivedAnswer(data, {
    open: setOpened,
    onRejected: () => {
      setSheetOpen(false);
      setDraft(EMPTY_DRAFT);
      leave();
    },
    onRejectFailed: () => setSheetOpen(false),
  });

  // 더 볼 것이 없는 요청: 내가 거절함, 어디서도 못 찾음. 새 일정으로 바뀌었으면 7d 를 그린다
  const over = view === 'rejected' || missing;
  const settled = !data.sending;
  useEffect(() => {
    if (!focused || !over || !settled) return;
    leave();
  }, [focused, leave, over, settled]);

  const shown: ShownDialog | null = data.unread ? 'unread' : (shownDialog(opened, view) ?? sign.dialog);
  const close = () => setOpened(null);
  const dialogs = (
    <ReceivedDialogs
      dialog={shown}
      data={data}
      draft={draft}
      signing={sign.busy}
      acts={{
        close,
        accept: answer.accept,
        reject: () => answer.reject(rejectBody(draft.reason, draft.message)),
        undo: answer.undo,
        home,
        leave,
        afterBalance: () => {
          close();
          if (closed) leave();
        },
        reread: data.reread,
        closeSign: sign.closeDialog,
        retrySign: sign.retry,
      }}
    />
  );

  // 이 약속의 바뀐 내용만 보인다. 함께 바뀐 다른 분의 약속은 말하지 않는다
  if (view === 'applied') return <R7dChanged contractId={contractId} detail={data.detail} change={data.change} title="일정 바꾸기 요청" onBack={back} />;
  if (section === 'signed')
    return (
      <>
        <S1Signed data={data} onHome={home} onUndo={() => setOpened('undo')} onBack={back} />
        {dialogs}
      </>
    );
  if (section === 'sign')
    return (
      <>
        <SignNewPaper data={data} sign={sign} onHome={home} onUndo={() => setOpened('undo')} onBack={back} />
        {dialogs}
      </>
    );
  // 시트가 떠 있으면 알림창은 시트 안에 둔다(창 위의 창)
  return (
    <>
      <S1Request data={data} answering={sheetOpen} onAccept={() => setOpened('accept')} onReject={() => setSheetOpen(true)} onBack={back} />
      <S2RejectSheet
        visible={sheetOpen}
        call={call}
        draft={draft}
        onChange={setDraft}
        disabled={view !== 'respond' || data.late || data.sending || data.unread}
        onSend={() => setOpened('reject')}
        onClose={() => setSheetOpen(false)}
      >
        {sheetOpen ? dialogs : null}
      </S2RejectSheet>
      {sheetOpen ? null : dialogs}
    </>
  );
}
