// 7b s2 거절 이유(피그마 1208 프론트 1898:3333, 머리 말풍선 1953:330): 이유 칩 넷(안 골라도 됨)과 덧붙이는 말 100자. 빌려준 사람 화면, 주인 진성민(4.6.2)
// 쓰던 이유와 말은 부른 화면이 갖고 있어 돌아갔다가 다시 와도 남는다. 화면 기억에만 두고 기록이나 주소에 남기지 않는다.
// 다시 보낼 수 있는 날(피그마 「2월 27일까지」)은 거절한 뒤 서버 이력에서만 알 수 있어, 여기서는 날짜 없이 말한다(src/api/MISSING.md).
// 요청 3번째이거나 원래 상환일 전날이 지났으면 상대가 다시 보낼 수 없어 그 말을 뺀다(F-CTR-27).

import { View } from 'react-native';

import { canRepropose, REASON_LABEL } from '@/domain/changeRequest';
import { kstDateOf } from '@/domain/dates';
import { BundleButtons, BundleNote } from '@/features/helper/borrower/parts/BundleParts';
import type { ReceivedData } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedData';
import { RECEIVED_STEP, ReceivedPage, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import type { RejectDraft } from '@/features/helper/lender/R7mBundleReceived/S2RejectSheet';
import type { ChangeRejectReason } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Choice } from '@/ui/Choice';
import { Field } from '@/ui/Field';

import { styles } from '../../shared/parts/ChangeParts.styles';

const REASONS = (['MORE_INSTALLMENTS', 'DATE', 'AMOUNT', 'OTHER'] as const).map((value) => ({ value, label: REASON_LABEL[value] }));
/** 덧붙이는 말 글자 수(API-CTR-32 message) */
const MESSAGE_MAX = 100;

type Props = { data: ReceivedData; draft: RejectDraft; onChange: (draft: RejectDraft) => void; disabled: boolean; onSend: () => void; onBack: () => void };

export function S2Reason({ data, draft, onChange, disabled, onSend, onBack }: Props) {
  const { reason, message } = draft;
  const again = canRepropose(data.change, data.limits?.requestsMax ?? 3, kstDateOf(data.now));
  return (
    <ReceivedPage step={RECEIVED_STEP.answer} onBack={onBack}>
      <View style={styles.bubbleHead}>
        <BubbleHeader otter="peekSweat" lead={{ kind: 'person', name: data.peerName, text: '님에게 거절을 보내요' }} title={'어떤 점이\n어려운가요?'} />
      </View>
      <ReceivedPlate>
        <Card>
          <View style={styles.tile}>
            <Choice<ChangeRejectReason> title="거절 이유" hint="고르지 않아도 돼요" options={REASONS} selected={reason ? [reason] : []} onChange={([next]) => onChange({ reason: next ?? null, message })} />
          </View>
        </Card>
        <Card>
          <View style={styles.tile}>
            <Field label="덧붙이는 말" value={message} onChangeText={(next) => onChange({ reason, message: next })} multiline maxLength={MESSAGE_MAX} showCount />
          </View>
        </Card>
      </ReceivedPlate>
      <BundleNote text={`거절해도 지금 일정 그대로예요${again ? `\n${data.call}은 고쳐서 다시 보낼 수 있어요` : ''}`} />
      <BundleButtons>
        <Button label="거절 보내기" onPress={onSend} disabled={disabled} />
        <View style={styles.below}>
          <Button label="돌아가기" kind="white" onPress={onBack} />
        </View>
      </BundleButtons>
    </ReceivedPage>
  );
}
