// 볼 수 없는 약속(403, 404) 안내. 송금 주소(FundRoute)와 F4j 가 같이 쓴다. 주인 진성민(4.4.5, 4.4.8)

import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';

import { styles } from '../../../sign/shared/SignRoute.styles';
import { FundProgress } from './FundTiles';

export function NoContract({ title, onHome }: { title: string; onHome: () => void }) {
  return (
    <Page title={title} progress={<FundProgress />} onBack={onHome}>
      <View style={styles.message}>
        <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
        <Button label="홈으로" onPress={onHome} />
      </View>
    </Page>
  );
}
