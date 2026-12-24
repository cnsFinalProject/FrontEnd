// 내 서명 뒤 상대 서명 기다림: F4c s3(1859:2068 둘레, 대면 계약 빌려주는 사람), F4e s1(비대면 계약 빌려주는 사람), F4h s6(빌리는 사람), 주인 진성민
// 「홈에서 기다리기」 → 홈, 「약속 취소」 → 알림창 → API-CTR-19 QUIT(둘째 서명 전에만 받음, 내 서명은 효력이 없어짐).
// 상대가 서명하면 5초 다시 읽기로 알고 SignRoute 가 다음으로 넘긴다(실시간 RT-07 전). 재촉 버튼은 없다(12.07 회의).
// F4h s6 은 다른 화면으로 넘어가므로 「도윤님이 서명했어요」 띠를 3초 보인 뒤 넘긴다(onArrived, docs/frontend.md 화면 사이 이동).

import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useMyName } from '@/api/sign';
import { callName } from '@/domain/people';
import { Button } from '@/ui/Button';
import { NoticeBar } from '@/ui/NoticeBar';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { useNow } from '@/ui/useNow';

import { ARRIVAL_MS } from '../../../connect/shared/arrival';
import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { UnreadNotice } from '../../../negotiate/shared/parts/UnreadNotice';
import { type QuitFailure, useSafetyFlow } from '../hooks/useSafetyFlow';
import { CancelContract, type CancelCopy } from '../parts/SignDialogs';
import { SignWaitBody } from '../parts/SignSteps';
import type { SignScreenProps } from '../signScreen';
import { styles } from './ReadAndSign.styles';

/** 앱바 제목(F4c s3, s4, F4h s6) */
export const SIGN_PAGE_TITLE = '원문 읽고 서명';

const noNext = () => undefined;

type Props = SignScreenProps & {
  /** 앱바 제목. F4e 만 「서명 진행」 */
  title?: string;
  cancelCopy: (peerCall: string) => CancelCopy;
  /** 상대가 서명해 서명이 끝남. 띠를 다 보였거나 누르면 부른다 */
  onArrived?: () => void;
  /** 약속 취소가 되지 않음(useSafetyFlow) */
  onQuitFailed?: (found: QuitFailure) => void;
};

export function SignWait({ contractId, detail, sending, unread, ended, reloading, onReload, onHome, title = SIGN_PAGE_TITLE, cancelCopy, onArrived, onQuitFailed }: Props) {
  const locked = sending || unread || ended || onArrived !== undefined;
  const flow = useSafetyFlow({ contractId, offerId: detail.latestOffer?.offerId, questions: [], locked, onNext: noNext, onQuitFailed });
  const myName = useMyName(detail.myRole);
  const peerName = detail.peer?.name ?? '상대';
  const peerCall = callName(peerName);
  return (
    <Page title={title} progress={<StepProgress steps={CONNECT_STEPS} current={2} />} onBack={onHome} footer={onArrived ? <SignedBar text={`${peerCall}님이 서명했어요`} onDone={onArrived} /> : undefined}>
      <SignWaitBody myRole={detail.myRole} myName={myName} peerName={peerName} signatures={detail.document?.signatures} />
      <View style={styles.after}>
        <Button label="홈에서 기다리기" kind="white" onPress={onHome} />
        <Button label="약속 취소" kind="text" danger onPress={flow.askCancel} disabled={locked} />
      </View>
      <CancelContract visible={flow.dialog === 'cancel' && !unread && !ended && !onArrived} busy={flow.quitting} copy={cancelCopy(peerCall)} onCancel={flow.quit} onClose={flow.closeDialog} />
      <UnreadNotice visible={unread && !ended} busy={reloading} onReload={onReload} onHome={onHome} />
    </Page>
  );
}

/** 도착 띠. ARRIVAL_MS 가 지나거나 누르면 onDone. 휴대폰 시계가 바뀌어도 제때 끝나게 타이머로 끝내고, 시계는 노랑 줄 길이에만 쓴다 */
function SignedBar({ text, onDone }: { text: string; onDone: () => void }) {
  const [startedAt] = useState(() => Date.now());
  const left = 1 - (useNow(250) - startedAt) / ARRIVAL_MS;
  useEffect(() => {
    const timer = setTimeout(onDone, ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, [onDone]);
  return <NoticeBar text={text} onPress={onDone} progress={left} />;
}
