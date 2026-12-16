// F2a s2 QR 띄우기, 피그마 1208 프론트 F2a 1258:23923 (12.10 틀, 확정 시안 C3), 빌려주는 사람
// 판 머리줄 「QR 띄우기 2 / 5」, 「상대 폰으로 이 QR을 찍어 주세요」, QR 판 + 3분 막대, 「비대면 계약으로 바꾸기 ›」(F-CTR-05).

import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { SwapIcon } from '../../shared/parts/ConnectIcons';
import { QrPlate, type QrState } from './parts/QrPlate';
import { styles } from './S2ShowQr.styles';

type Props = {
  qrState: QrState;
  token: string | undefined;
  ratio: number | null;
  clock: string | null;
  onRetry: () => void;
  retrying: boolean;
  onSwitch: () => void;
  switching: boolean;
};

export function S2ShowQr({ qrState, token, ratio, clock, onRetry, retrying, onSwitch, switching }: Props) {
  const used = qrState === 'used';
  return (
    <StepCard header={{ index: 2, total: 5, title: 'QR 띄우기', done: true }} title={'상대 폰으로\n이 QR을 찍어 주세요'}>
      <QrPlate state={qrState} token={token} ratio={ratio} clock={clock} onRetry={onRetry} retrying={retrying} />
      <Pressable
        onPress={onSwitch}
        disabled={switching || used}
        accessibilityRole="button"
        accessibilityLabel="비대면 계약으로 바꾸기"
        accessibilityState={{ disabled: switching || used, busy: switching }}
        style={({ pressed }) => [styles.switch, pressed && styles.switchPressed]}
      >
        <View style={styles.switchChip}>
          <SwapIcon size={size.icon} color={colors.surface} />
        </View>
        <Text style={styles.switchText}>비대면 계약으로 바꾸기</Text>
        {switching ? <ActivityIndicator color={colors.lend} /> : <Text style={styles.switchChevron}>›</Text>}
      </Pressable>
    </StepCard>
  );
}
