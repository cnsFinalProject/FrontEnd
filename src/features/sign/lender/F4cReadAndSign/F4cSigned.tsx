// F4c 내 서명 뒤, 피그마 「1208 프론트」 F4c s3 상대 서명 기다림(1859:2068 둘레), s4 체결(1859:2089 둘레), 대면 계약, 빌려주는 사람, 주인 진성민
// SignRoute 가 상세로 고른다: 서명 단계에서 내 서명이 있으면(WAIT_PEER_SIGN) s3, 이 화면을 보는 동안 두 사람 서명이 끝나면(CONCLUDED) s4.
// 비대면 계약(초대)은 같은 판을 F4e(4.4.4)가 그린다(피그마 F4e 메모 「F4c s3 s4 판 그대로」). 그래서 판은 shared/parts/SignSteps.tsx 에 둔다.
// s3: 「홈에서 기다리기」 → 홈, 「약속 취소」 → a2 「약속을 그만둘까요?」 → API-CTR-19 QUIT(둘째 서명 전에만 받음, 내 서명은 효력이 없어짐).
//     상대가 서명하면 5초 다시 읽기로 알고 s4 로 바뀐다(실시간 RT-07 전). 재촉 버튼은 없다(12.07 회의).
// s4: 「30만 원 보내러 가기」 → /contract/[id]/fund (F4f, 4.4.5). 차용증은 아직 내려받을 수 없어 저장 버튼이 없다(F-CTR-21).

import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useMe } from '@/api/user';
import { moneyText } from '@/domain/money';
import { callName } from '@/domain/people';
import type { Contract } from '@/types';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { UnreadNotice } from '../../../negotiate/shared/parts/UnreadNotice';
import { useSafetyFlow } from '../../shared/hooks/useSafetyFlow';
import { SignDonePlate, SignWaitBody } from '../../shared/parts/SignSteps';
import { A2QuitAfterSign } from './F4cReadAndSign.dialogs';
import { styles } from './F4cReadAndSign.styles';

type Props = {
  contractId: number;
  detail: Contract;
  phase: 'wait' | 'done';
  sending: boolean;
  unread: boolean;
  ended: boolean;
  reloading: boolean;
  onReload: () => void;
  onHome: () => void;
};

const noNext = () => undefined;

export function F4cSigned({ contractId, detail, phase, sending, unread, ended, reloading, onReload, onHome }: Props) {
  const router = useRouter();
  const me = useMe();
  const locked = sending || unread || ended;
  const flow = useSafetyFlow({ contractId, questions: [], locked, onNext: noNext });
  const peerName = detail.peer?.name ?? '상대';
  const myName = me.data?.name ?? '나';
  const people = { myRole: detail.myRole, myName, peerName, signatures: detail.document?.signatures };
  const amount = detail.latestOffer?.terms.amount;
  const progress = <StepProgress steps={CONNECT_STEPS} current={2} />;

  if (phase === 'done')
    return (
      <Page title="원문 읽고 서명" progress={progress} onBack={onHome}>
        <SignDonePlate {...people} contractNo={detail.contractNo} />
        <View style={styles.after}>
          <Button
            label={amount === undefined ? '돈 보내러 가기' : `${moneyText(amount)} 보내러 가기`}
            onPress={() => router.replace({ pathname: '/contract/[id]/fund', params: { id: String(contractId) } })}
          />
        </View>
      </Page>
    );

  return (
    <Page title="원문 읽고 서명" progress={progress} onBack={onHome}>
      <SignWaitBody {...people} />
      <View style={styles.after}>
        <Button label="홈에서 기다리기" kind="white" onPress={onHome} />
        <Button label="약속 취소" kind="text" danger onPress={flow.askCancel} disabled={locked} />
      </View>
      <A2QuitAfterSign visible={flow.dialog === 'cancel' && !unread && !ended} busy={flow.quitting} peerCall={callName(peerName)} onQuit={flow.quit} onClose={flow.closeDialog} />
      <UnreadNotice visible={unread && !ended} busy={reloading} onReload={onReload} onHome={onHome} />
    </Page>
  );
}
