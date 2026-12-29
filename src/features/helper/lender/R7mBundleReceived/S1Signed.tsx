// 7m s1 변형 「수락하고 서명했어요」(12.16 1971:197): 하린님 서명까지 끝나기를 기다린다. 주인 탁유진(18번)
// 서명 시각과 새 차용증 번호는 서버 값이고, 모르면 그 줄을 뺀다. 확정 전이면 언제든 수락을 취소할 수 있다(API-CTR-36).

import { View } from 'react-native';

import { signedSub } from '@/domain/bundleReceived';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Row } from '@/ui/Row';

import { BundleButtons } from '../../shared/parts/BundleParts';
import type { ReceivedData } from './hooks/useReceivedData';
import { SignedIcon, TogetherIcon } from './parts/ReceivedIcons';
import { RECEIVED_STEP, ReceivedHead, ReceivedPage, ReceivedPlate, RequestSchedule } from './parts/ReceivedParts';
import { styles } from '../../shared/parts/PaperSign.styles';

type Props = { data: ReceivedData; onHome: () => void; onUndo: () => void; onBack: () => void };

export function S1Signed({ data, onHome, onUndo, onBack }: Props) {
  return (
    <ReceivedPage step={RECEIVED_STEP.paper} onBack={onBack}>
      <ReceivedHead
        look="paper"
        lead={{ kind: 'person', name: data.peerName, text: '님에게 수락했어요' }}
        title={'모두 수락하면\n함께 바뀌어요'}
        limits={data.limits}
      />
      <ReceivedPlate>
        <Card>
          <Row icon={<SignedIcon />} title="수락하고 서명했어요" sub={signedSub(data.signedAt, data.paper?.docNo)} />
        </Card>
        <Card>
          <Row
            icon={<TogetherIcon />}
            title={`${data.call} 서명까지 끝나야 바뀌어요`}
            sub="그 전까지는 지금 일정 그대로예요. 한 분이라도 거절하거나 기한이 지나면 내 서명도 없던 것이 돼요."
          />
        </Card>
        <RequestSchedule change={data.change} changedOnly />
      </ReceivedPlate>
      <BundleButtons>
        <Button label="홈으로" kind="white" onPress={onHome} />
        <View style={styles.under}>
          <Button label="수락 취소하기" kind="text" danger onPress={onUndo} disabled={data.closed || data.sending || data.unread} />
        </View>
      </BundleButtons>
    </ReceivedPage>
  );
}
