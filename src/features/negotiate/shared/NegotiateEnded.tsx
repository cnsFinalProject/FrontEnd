// 협상 종료 자리(F3c, F3d 는 4.3.7, 4.3.8 에서 이 자리에 그린다), 주인 진성민
// 지금은 끝났다는 것과 「홈으로」만 보인다.

import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import type { Contract } from '@/types';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';

import { CONNECT_STEPS } from '../../connect/shared/connectSteps';
import { styles } from './NegotiateRoute.styles';

export function NegotiateEnded(_props: { contractId: number; detail: Contract }) {
  const router = useRouter();
  const goHome = () => router.dismissTo('/(tabs)/home');
  return (
    <Page title="협상 종료" progress={<StepProgress steps={CONNECT_STEPS} current={1} />} onBack={goHome}>
      <View style={styles.message}>
        <Text style={styles.messageTitle}>협상이 끝났어요</Text>
        <Text style={styles.messageText}>약속은 맺지 않았고 오간 돈도 없어요.</Text>
        <Button label="홈으로" onPress={goHome} />
      </View>
    </Page>
  );
}
