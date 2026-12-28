// F8b s3 갚을 날 남기기(사정 알리기), 피그마 12.20 F8b 2342:281(3 / 4), 주인 탁유진(12번)
// 머리 글 「갚을 날 남기기 / 언제 갚을 수 있어요?」 → 판 「사정 알리기」: 날짜 칸과 사정 칸 → 「도윤님께 가는 말」 미리보기(날짜를 고른 뒤)
// → 안내 「남기기만 해서 약속 조건과 연체는 그대로예요」. 아래 고정 주 「3/5에 갚겠다고 남기기」(→ a1) + 흰 「일정 바꾸기 요청」(→ 7a).
// 날짜를 고르기 전에는 주 버튼을 잠근다. 「일정 바꾸기 요청」은 s2 나누기, 미루기와 같은 때 흐리게 + 이유 한 줄(12-22 총괄 결정 2).

import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { MessageBox } from '../../shared/parts/MessageBox';
import { styles } from '../../shared/overdue.styles';
import { NotifyForm } from './parts/NotifyForm';

type Props = {
  title: string;
  stepCount: number;
  today: string;
  payDate: string | null;
  reason: string;
  onPayDate: (date: string) => void;
  onReason: (reason: string) => void;
  /** 「도윤님께 가는 말」 */
  previewLabel: string;
  /** 미리보기 글(날짜를 고르기 전에는 null) */
  preview: string | null;
  sendLabel: string;
  sending: boolean;
  changeReason: string | null;
  onSend: () => void;
  onChange: () => void;
  onBack: () => void;
};

export function S3Notify(props: Props) {
  const { title, stepCount, today, payDate, reason, onPayDate, onReason, previewLabel, preview, sendLabel, sending, changeReason, onSend, onChange, onBack } = props;
  const footer = (
    <View style={styles.footer}>
      <Button label={sendLabel} onPress={onSend} disabled={!payDate} busy={sending} />
      {changeReason ? <Text style={styles.footerReason}>{changeReason}</Text> : null}
      <Button kind="white" compact label="일정 바꾸기 요청" onPress={onChange} faded={Boolean(changeReason) || sending} />
    </View>
  );
  return (
    <Page title={title} onBack={onBack} footer={footer}>
      <View style={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.headingLead}>갚을 날 남기기</Text>
          <Text style={styles.headingTitle} accessibilityRole="header">
            언제 갚을 수 있어요?
          </Text>
        </View>
        <StepCard header={{ index: 3, total: stepCount, title: '사정 알리기' }}>
          <NotifyForm today={today} payDate={payDate} reason={reason} onPayDate={onPayDate} onReason={onReason} disabled={sending} />
          {preview ? <MessageBox label={previewLabel} text={preview} /> : null}
          <Text style={styles.plateNote}>남기기만 해서 약속 조건과 연체는 그대로예요</Text>
        </StepCard>
      </View>
    </Page>
  );
}
