// F2b s2 초대 보냄, 기다림(2 / 3), 피그마 1208 프론트 F2b 1258:25392, 주인 진성민
// 상대가 받기 전에는 서버가 이름 일부(「이하*」)만 준다(공통 데이터 정의 Peer.name). 피그마의 「이하린님」 대신 받은 값 그대로.

import { View } from 'react-native';

import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { HomeIcon, SendIcon } from '../../shared/parts/ConnectIcons';
import { NonFaceCard } from '../../shared/parts/NonFaceCard';
import { styles } from './F2bInviteById.styles';

type Props = {
  peerName: string;
  loginId?: string;
  /** 「2:59」. 만료 시각이 없으면 null(줄 숨김) */
  clock: string | null;
  onHome: () => void;
  onWithdraw: () => void;
  /** 상대가 이미 받은 띠 중, 돌아와 첫 다시 읽기를 기다리는 중에는 거두기를 잠근다 */
  withdrawDisabled: boolean;
};

export function S2WaitInvite({ peerName, loginId, clock, onHome, onWithdraw, withdrawDisabled }: Props) {
  return (
    <StepCard header={{ index: 2, total: 3, title: '초대 보냄, 기다림' }} title={`${peerName}님께 초대를 보냈어요`}>
      <NonFaceCard
        icon={<SendIcon size={size.icon + 4} color={colors.surface} />}
        title={`${peerName}님을 기다려요`}
        sub={loginId}
        time={{ label: '남은 시간', value: clock }}
      />
      <View style={styles.waitActions}>
        <Button kind="white" label="홈에서 기다리기" icon={<HomeIcon size={size.icon} color={colors.action} />} onPress={onHome} />
        <Button kind="text" danger label="보낸 초대 거두기" onPress={onWithdraw} disabled={withdrawDisabled} />
      </View>
    </StepCard>
  );
}
