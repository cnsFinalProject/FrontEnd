// F2d s3 도윤님 확인 기다림, 피그마 1208 프론트 F2d 1258:26431 (12.10 틀), 빌리는 사람(찍는 쪽)
// 판 머리줄 「도윤님 확인 기다림 3 / 4」, 「상대방의 응답을 기다리고 있어요」, 펄스 링 + 이름 + 「연결 18:40」, 「연결 끊기」(F-CTR-06) → a4.
// 「연결 18:40」은 connectedAt 만 보이므로(사용자 12.17 결정) 협상 전인 이 구역에서는 숨는다(피그마에는 있음).
// 도윤님이 「맞아요」를 누르면 하단 고정 영역(구역 3) 띠 「도윤님이 「맞아요」를 눌렀어요」(F2dScanQr 의 footer).

import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';

import { PulseAvatar } from '../../shared/parts/PulseAvatar';
import { styles } from './S3WaitPeer.styles';

type Props = {
  /** 실명 전체 「박도윤」 */
  peerName: string;
  /** 부름말 「도윤」 */
  peerCall: string;
  /** 「18:40」(connectedAt), 없으면 줄을 숨김 */
  clock: string | null;
  onDisconnect: () => void;
  /** 돌아와 첫 다시 읽기를 기다리는 동안 잠금 */
  disabled?: boolean;
};

export function S3WaitPeer({ peerName, peerCall, clock, onDisconnect, disabled }: Props) {
  return (
    <StepCard header={{ index: 3, total: 4, title: `${peerCall}님 확인 기다림` }}>
      <Text style={styles.headline} accessibilityRole="header">
        {'상대방의 응답을\n기다리고 있어요'}
      </Text>
      <View style={styles.card}>
        <PulseAvatar name={peerCall} />
        <Text style={styles.name}>{peerName}</Text>
        {clock ? (
          <View style={styles.time} accessible accessibilityLabel={`연결 ${clock}`}>
            <Text style={styles.timeLabel}>연결</Text>
            <Text style={styles.timeValue}>{clock}</Text>
          </View>
        ) : null}
      </View>
      <Button kind="white" danger label="연결 끊기" onPress={onDisconnect} disabled={disabled} />
    </StepCard>
  );
}
