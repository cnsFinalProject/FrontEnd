// 7a s2 확인(피그마 1208 프론트 1886:1788, 머리 말풍선 1953:248): 바뀔 일정, 보낼 말, 24시간 안내, 보내기. 빌린 사람 화면, 주인 진성민(4.6.1)
// 같은 변경 안에서 다시 보내는 요청이면 버튼 끝에 「(2/3)」. 거절된 안과 같으면 버튼 대신 고쳐 달라고 한다(API-CTR-29 SAME_AS_REJECTED).

import { Text, View } from 'react-native';

import { FitText } from '@/features/contract/shared/parts/FitText';
import { BundleButtons } from '@/features/helper/borrower/parts/BundleParts';
import { ReceivedHead, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { DocumentIcon } from '@/features/sign/shared/parts/SignIcons';
import type { ChangeLimits, ChangeRequest, Installment } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Field } from '@/ui/Field';
import { ClockMark } from '@/ui/Marks';
import { Row } from '@/ui/Row';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { BeforeAfter } from '../../shared/parts/BeforeAfter';
import { styles as shared } from '../../shared/parts/ChangeParts.styles';
import { styles } from './R7aSendRequest.styles';

/** 보낼 말 글자 수(피그마 「48 / 100」) */
const MESSAGE_MAX = 100;

type Props = {
  /** 빌려준 사람이 바꿔 줌(7f s2) */
  lender: boolean;
  peerName: string;
  /** 「도윤님」, 「하린님」 */
  call: string;
  myCall: string;
  limits: ChangeLimits | null;
  plan: Pick<ChangeRequest, 'before' | 'after'>;
  installments: readonly Installment[];
  message: string;
  onMessage: (text: string) => void;
  /** 거절된 안과 같음 */
  same: boolean;
  sending: boolean;
  disabled: boolean;
  onSend: () => void;
  onBack: () => void;
};

export function S2Confirm({ lender, peerName, call, myCall, limits, plan, installments, message, onMessage, same, sending, disabled, onSend, onBack }: Props) {
  const again = limits && limits.requestsInCurrent > 0 ? ` (${Math.min(limits.requestsInCurrent + 1, limits.requestsMax)}/${limits.requestsMax})` : '';
  const label = `${call}께 보내기${again}`;
  return (
    <>
      <ReceivedHead look="paper" lead={{ kind: 'person', name: peerName, text: '님에게 이렇게 보내요' }} title={'이대로\n보낼까요?'} limits={limits} />
      <ReceivedPlate>
        <BeforeAfter change={plan} installments={installments} paidWord={lender ? '받았어요' : '냈어요'} giving={lender} />
        <Card>
          <View style={styles.message}>
            <Field label={`${call}께 보낼 말`} value={message} onChangeText={onMessage} multiline maxLength={MESSAGE_MAX} showCount placeholder="안 써도 돼요" disabled={sending} />
          </View>
        </Card>
      </ReceivedPlate>
      <View style={styles.secondPlate}>
        <ReceivedPlate>
          <Card>
            <Row icon={<ClockMark size={size.icon} color={colors.action} />} title="24시간 안에 답을 받아요" sub="답이 오기 전에는 지금 일정대로예요" />
          </Card>
          <Card>
            <Row icon={<DocumentIcon />} title="수락하면 새 차용증을 써요" sub={`${call}이 먼저, 이어서 ${myCall}이 서명해요`} />
          </Card>
        </ReceivedPlate>
      </View>
      {same ? (
        <View style={styles.sameNote} accessible accessibilityLiveRegion="polite">
          <Text style={[styles.sameTitle, keepAll]} {...hangulWord}>
            거절된 안과 같아요
          </Text>
          <Text style={[styles.sameSub, keepAll]} {...hangulWord}>
            날짜나 금액을 바꿔 주세요
          </Text>
        </View>
      ) : null}
      <BundleButtons>
        {same ? null : (
          <Button
            label={label}
            onPress={onSend}
            busy={sending}
            disabled={disabled}
            // 좁은 화면이나 큰 글자에서 두 줄이 되면 높이가 정해진 버튼에서 위아래가 잘린다
            renderLabel={(style) => (
              <FitText style={style} boxStyle={styles.sendLabel}>
                {label}
              </FitText>
            )}
          />
        )}
        <View style={same ? null : shared.below}>
          <Button label="다시 고치기" kind={same ? 'primary' : 'white'} onPress={onBack} disabled={sending} />
        </View>
      </BundleButtons>
    </>
  );
}
