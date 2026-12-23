// 약속 상세와 영수증의 빈 틀 + 알림창: 불러오는 중이면 빈 틀만, 실패면 a1 「약속을 불러오지 못했어요」, 없는 약속이나 남의 약속이면
// a2 「이 약속을 볼 수 없어요」. 주인 탁유진. 피그마 12.18 F5a a1 2204:302, a2 2204:344, 12.19 F5c a1, a2, 12.20 F6f a1, a2.
// RoleRoute(src/ui)의 fallback 으로도 쓴다. 덮개를 눌러도 닫지 않는다(빈 틀만 남지 않게). 「홈으로」는 홈까지 쌓인 화면을 닫는다.
// 빈 틀 모양(frame): 'detail' = 약속 상세 판 하나(카드, 타일, 원장), 'moneyIn' = 들어옴 판 둘(12.19 F5b a1 2235:1355, 12.20 F6e a1 2321:139
// 「받은 돈」 받은 돈 타일 323 + 영수증 줄 76, 「남은 돈」 약속 카드 183). 4.5.2 들어옴에서 더함.

import { router } from 'expo-router';
import { View } from 'react-native';

import { isApiError } from '@/api/client';
import { CANNOT_SEE_CODES } from '@/domain/cannotSee';
import type { RoleFallbackProps } from '@/ui/RoleRoute';
import { Page } from '@/ui/Page';
import { Sheet } from '@/ui/Sheet';
import { StepCard } from '@/ui/StepCard';

import { styles } from './DetailFallback.styles';

/** 서버가 「볼 수 없음」으로 답한 코드: 다시 불러와도 같다(목록은 domain/cannotSee 한 곳) */
const CANNOT_SEE = CANNOT_SEE_CODES;

type Props = RoleFallbackProps & {
  /** 앱바 제목. 기본 「약속 상세」(역할을 아직 모름) */
  title?: string;
  /** 빈 틀 모양. 기본 'detail' */
  frame?: 'detail' | 'moneyIn';
  /** 앱바 뒤로. 기본은 홈(끝난 약속에서 연 영수증은 연 화면으로, F6fReceipt). 알림창의 「홈으로」는 늘 홈 */
  onBack?: () => void;
};

const goHome = () => router.dismissTo('/(tabs)/home');

export function DetailFallback({ error, onRetry, retrying, title = '약속 상세', frame = 'detail', onBack = goHome }: Props) {
  const code = isApiError(error) ? error.code : undefined;
  const cannotSee = code !== undefined && CANNOT_SEE.has(code);
  const failed = error !== null && error !== undefined && !cannotSee;
  return (
    <Page title={title} onBack={onBack}>
      <View style={styles.body} accessible accessibilityLabel={error ? undefined : '불러오는 중이에요'}>
        <View style={styles.bubble} />
        {frame === 'moneyIn' ? (
          <View style={styles.plates}>
            <StepCard header={{ title: '받은 돈' }}>
              <View style={styles.moneyTile} />
              <View style={styles.receiptRow} />
            </StepCard>
            <StepCard header={{ title: '남은 돈' }}>
              <View style={styles.card} />
            </StepCard>
          </View>
        ) : (
          <View style={styles.plate}>
            <View style={styles.card} />
            <View style={styles.tile} />
            <View style={styles.ledger} />
          </View>
        )}
      </View>
      <Sheet
        visible={failed}
        tone="warn"
        title="약속을 불러오지 못했어요"
        body="연결을 확인하고 다시 불러와 주세요."
        primary={{ label: '다시 불러오기', onPress: onRetry, busy: retrying }}
        secondary={{ label: '홈으로', onPress: goHome }}
        onClose={() => undefined}
      />
      <Sheet
        visible={cannotSee}
        tone="warn"
        title="이 약속을 볼 수 없어요"
        body="약속을 맺은 두 사람만 볼 수 있어요."
        primary={{ label: '홈으로', onPress: goHome }}
        onClose={() => undefined}
      />
    </Page>
  );
}
