// 내 서명 뒤 상대 서명 기다림: F4c s3(1859:2068 둘레, 대면 계약 빌려주는 사람), F4h s6(빌리는 사람), 주인 진성민
// 「홈에서 기다리기」 → 홈, 「약속 취소」 → 알림창 → API-CTR-19 QUIT(둘째 서명 전에만 받음, 내 서명은 효력이 없어짐).
// 상대가 서명하면 5초 다시 읽기로 알고 SignRoute 가 다음으로 넘긴다(실시간 RT-07 전). 재촉 버튼은 없다(12.07 회의).

import { View } from 'react-native';

import { callName } from '@/domain/people';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { UnreadNotice } from '../../../negotiate/shared/parts/UnreadNotice';
import { useSafetyFlow } from '../hooks/useSafetyFlow';
import { CancelContract, type CancelCopy } from '../parts/SignDialogs';
import { SignWaitBody } from '../parts/SignSteps';
import type { SignScreenProps } from '../signScreen';
import { styles } from './ReadAndSign.styles';

const noNext = () => undefined;

type Props = SignScreenProps & { myName: string; cancelCopy: (peerCall: string) => CancelCopy };

export function SignWait({ contractId, detail, sending, unread, ended, reloading, onReload, onHome, myName, cancelCopy }: Props) {
  const locked = sending || unread || ended;
  const flow = useSafetyFlow({ contractId, questions: [], locked, onNext: noNext });
  const peerName = detail.peer?.name ?? '상대';
  return (
    <Page title="원문 읽고 서명" progress={<StepProgress steps={CONNECT_STEPS} current={2} />} onBack={onHome}>
      <SignWaitBody myRole={detail.myRole} myName={myName} peerName={peerName} signatures={detail.document?.signatures} />
      <View style={styles.after}>
        <Button label="홈에서 기다리기" kind="white" onPress={onHome} />
        <Button label="약속 취소" kind="text" danger onPress={flow.askCancel} disabled={locked} />
      </View>
      <CancelContract visible={flow.dialog === 'cancel' && !unread && !ended} busy={flow.quitting} copy={cancelCopy(callName(peerName))} onCancel={flow.quit} onClose={flow.closeDialog} />
      <UnreadNotice visible={unread && !ended} busy={reloading} onReload={onReload} onHome={onHome} />
    </Page>
  );
}
