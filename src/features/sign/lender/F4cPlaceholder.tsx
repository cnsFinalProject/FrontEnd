// F4c 원문 읽고 서명(4.4.3)이 들어올 자리, 빌려주는 사람, 주인 진성민. F4c 를 만들면 이 파일을 지운다.
// 안전 확인을 통과한 뒤에도 약속을 취소할 수 있게 F4a a2 흐름만 둔다. 다른 기기에서 먼저 통과했을 때
// 「멈추려면 약속을 취소해 주세요」라고 안내하기 때문이다. 피그마 F4c 의 「약속 취소」는 내 서명 뒤(s3)에만 있어, F4c 를 만들 때 서명 전 자리도 정한다.

import { View } from 'react-native';

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { Button } from '@/ui/Button';

import { UnreadNotice } from '../../negotiate/shared/parts/UnreadNotice';
import { useSafetyFlow } from '../shared/hooks/useSafetyFlow';
import { A2CancelContract } from './F4aSafetyCheck/F4aSafetyCheck.dialogs';

type Props = {
  contractId: number;
  peerCall: string;
  sending: boolean;
  unread: boolean;
  ended: boolean;
  reloading: boolean;
  onReload: () => void;
  onHome: () => void;
};

const noNext = () => undefined;

export function F4cPlaceholder({ contractId, peerCall, sending, unread, ended, reloading, onReload, onHome }: Props) {
  const locked = sending || unread || ended;
  const flow = useSafetyFlow({ contractId, questions: [], locked, onNext: noNext });
  return (
    <>
      <ScreenPlaceholder title="F4c 원문 읽고 서명" owner="진성민">
        <View>
          <Button label="약속 취소" kind="text" danger onPress={flow.askCancel} disabled={locked} />
        </View>
      </ScreenPlaceholder>
      <A2CancelContract visible={flow.dialog === 'cancel' && !unread && !ended} busy={flow.quitting} peerCall={peerCall} onCancel={flow.quit} onClose={flow.closeDialog} />
      <UnreadNotice visible={unread && !ended} busy={reloading} onReload={onReload} onHome={onHome} />
    </>
  );
}
