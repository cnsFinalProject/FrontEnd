// F2a s2 QR 판: 금색 면 + 흰 속판 QR + 노랑 남은 시간 막대 「2:59」, 주인 진성민
// QR 안에는 서버가 준 무작위 값(token)만 넣는다(이름, 금액 없음, F-CTR-05). 30초 갱신은 보이지 않고 QR 그림만 바뀐다.
// 살아 있는 값(live)일 때만 QR 을 그린다. 상대가 찍은 값(used), 3분 지남(expired), 새 값을 못 받아 끝난 값(failed)은
// 그림을 지우고 글로 바꾼다(F-CTR-05 「한 번 찍힌 QR은 바로 버린다」, 버려진 값을 다른 사람이 찍지 않게).

import { ActivityIndicator, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button } from '@/ui/Button';
import { colors, size } from '@/ui/theme';

import { styles } from './QrPlate.styles';

export type QrState = 'live' | 'loading' | 'used' | 'expired' | 'failed';

type Props = {
  state: QrState;
  /** state 가 live 일 때만 그린다 */
  token: string | undefined;
  /** 0~1, 남은 시간 막대 길이 */
  ratio: number | null;
  /** 「2:59」 */
  clock: string | null;
  /** failed 의 「다시 받기」 */
  onRetry: () => void;
  retrying: boolean;
};

const COVER_TEXT: Record<Exclude<QrState, 'live' | 'loading'>, string> = {
  used: '상대가 QR을 찍었어요',
  expired: 'QR 시간이 지났어요',
  failed: 'QR을 받지 못했어요',
};

export function QrPlate({ state, token, ratio, clock, onRetry, retrying }: Props) {
  const live = state === 'live' && token !== undefined;
  return (
    <View style={styles.card}>
      <View
        style={styles.board}
        accessible={state !== 'failed'}
        accessibilityRole={live ? 'image' : undefined}
        accessibilityLabel={live ? '상대가 찍을 QR' : state === 'loading' ? 'QR 만드는 중' : undefined}
      >
        {live ? (
          <QRCode value={token} size={size.qrCode} color={colors.ink} backgroundColor={colors.surface} ecl="M" />
        ) : state === 'loading' ? (
          <ActivityIndicator color={colors.action} />
        ) : (
          <View style={styles.cover}>
            <Text style={styles.coverText}>{COVER_TEXT[state as keyof typeof COVER_TEXT]}</Text>
            {state === 'failed' ? <Button kind="text" label="다시 받기" onPress={onRetry} busy={retrying} /> : null}
          </View>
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
