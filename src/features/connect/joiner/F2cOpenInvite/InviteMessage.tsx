// F2c 에서 구역 대신 보이는 판: 불러오는 중, 약속을 찾을 수 없어요. 주인 진성민

import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';

import { CONNECT_STEPS } from '../../shared/connectSteps';
import { styles } from './F2cOpenInvite.styles';

export const TITLE = '비대면 계약, 초대 열기';

/** 앱바와 진행바만 두고 가운데 한 줄 */
export function InviteMessage({ text, onBack }: { text: string; onBack: () => void }) {
  return (
    <Page title={TITLE} progress={<StepProgress steps={CONNECT_STEPS} current={0} />} onBack={onBack}>
      <View style={styles.message}>
        <Text style={styles.messageText}>{text}</Text>
      </View>
    </Page>
  );
}

/** 주소의 번호가 잘못됐거나 없는 약속 */
export function InviteMissing({ onHome }: { onHome: () => void }) {
  return (
    <Page title={TITLE} progress={<StepProgress steps={CONNECT_STEPS} current={0} />} onBack={onHome}>
      <View style={styles.message}>
        <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
        <Button label="홈으로" onPress={onHome} />
      </View>
    </Page>
  );
}
