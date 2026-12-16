// F2a s2 QR 판: 금색 면 + 흰 속판 QR + 노랑 남은 시간 막대 「2:59」, 주인 진성민
// QR 안에는 서버가 준 무작위 값(token)만 넣는다(이름, 금액 없음, F-CTR-05). 30초 갱신은 보이지 않고 QR 그림만 바뀐다.
// 상대가 찍으면(used) 그림을 흐리게 하고 더 받지 않는다(F-CTR-05 「한 번 찍힌 QR은 바로 버린다」).

import { ActivityIndicator, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { colors, size } from '@/ui/theme';

import { styles } from './QrPlate.styles';

type Props = {
  token: string | undefined;
  used: boolean;
  /** 0~1, 남은 시간 막대 길이 */
  ratio: number | null;
  /** 「2:59」 */
  clock: string | null;
};

export function QrPlate({ token, used, ratio, clock }: Props) {
  return (
    <View style={styles.card}>
      <View
        style={styles.board}
        accessible
        accessibilityRole="image"
        accessibilityLabel={used ? '상대가 찍은 QR' : '상대가 찍을 QR'}
      >
        {token ? (
          <View style={used && styles.used}>
            <QRCode value={token} size={size.qrCode} color={colors.ink} backgroundColor={colors.surface} ecl="M" />
          </View>
        ) : (
          <ActivityIndicator color={colors.action} accessibilityLabel="QR 만드는 중" />
        )}
      </View>
      <View style={styles.timeRow} accessible accessibilityLabel={clock ? `남은 시간 ${clock}` : undefined}>
        <View style={styles.track}>
          {ratio != null ? <View style={[styles.fill, { width: `${Math.min(1, Math.max(0, ratio)) * 100}%` }]} /> : null}
        </View>
        <Text style={styles.clock}>{clock ?? ' '}</Text>
      </View>
    </View>
  );
}
