// F2d s4 연결됨, 피그마 1208 프론트 F2d 1258:26431 (12.10 틀), 빌리는 사람(찍는 쪽)
// 판 머리줄 「연결됨 4 / 4」, 「박도윤님과 연결됐어요」, 연필 타일 「이제 내가 조건을 쓸 차례예요」 + 「연결 18:40」(F-CTR-09),
// 주 버튼 「조건 쓰기」 → F3a s1(/contract/[id]/negotiate). 첫 제안은 빌리는 사람(API-CTR-08).

import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { PencilIcon } from '../../shared/parts/ConnectIcons';
import { styles } from './S4Connected.styles';

type Props = {
  peerName: string;
  clock: string | null;
  onWrite: () => void;
};

export function S4Connected({ peerName, clock, onWrite }: Props) {
  return (
    <StepCard header={{ index: 4, total: 4, title: '연결됨', done: true }} title={`${peerName}님과\n연결됐어요`}>
      <View style={styles.card}>
        <View style={styles.tile} aria-hidden>
          <PencilIcon size={size.icon + 4} color={colors.ink} />
        </View>
        <Text style={styles.big}>{'이제 내가\n조건을 쓸 차례예요'}</Text>
        {clock ? (
          <Text style={styles.time} accessibilityLabel={`연결 ${clock}`}>
            {'연결 '}
            <Text style={styles.timeValue}>{clock}</Text>
          </Text>
        ) : null}
      </View>
      <Button label="조건 쓰기" icon={<PencilIcon size={size.icon - 4} color={colors.surface} />} onPress={onWrite} />
    </StepCard>
  );
}
