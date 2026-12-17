// F2a s3 확인 기다림, 피그마 1208 프론트 F2a 1258:23923 (12.10 틀, 확정 시안 B1), 빌려주는 사람
// 판 머리줄 「하린님 확인 기다림 3 / 5」, 「상대방의 응답을 기다리고 있어요」, 펄스 링 + 이름 + 「연결 18:40」, 「연결 끊기」(F-CTR-06).

import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';

import { PulseAvatar } from '../../shared/parts/PulseAvatar';
import { styles } from './S3WaitPeer.styles';

type Props = {
  /** 실명 전체 「이하린」 */
  peerName: string;
  /** 부름말 「하린」 */
  peerCall: string;
  /** 「18:40」, 없으면 줄을 숨김 */
  joinedClock: string | null;
  onDisconnect: () => void;
};

export function S3WaitPeer({ peerName, peerCall, joinedClock, onDisconnect }: Props) {
  return (
    <StepCard header={{ index: 3, total: 5, title: `${peerCall}님 확인 기다림` }}>
      <Text style={styles.headline} accessibilityRole="header">
        {'상대방의 응답을\n기다리고 있어요'}
      </Text>
      <View style={styles.card}>
        <PulseAvatar name={peerCall} />
        <Text style={styles.name}>{peerName}</Text>
        {joinedClock ? (
          <View style={styles.time} accessible accessibilityLabel={`연결 ${joinedClock}`}>
            <Text style={styles.timeLabel}>연결</Text>
            <Text style={styles.timeValue}>{joinedClock}</Text>
          </View>
        ) : null}
      </View>
      <Button kind="white" danger label="연결 끊기" onPress={onDisconnect} />
    </StepCard>
  );
}
