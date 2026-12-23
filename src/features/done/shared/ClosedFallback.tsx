// 끝난 약속 화면의 빈 틀 + 알림창, 주인 탁유진(13번)
// 불러오는 중이면 빈 틀만, 읽기 실패면 a1(F9e 「약속을⏎불러오지 못했어요」, F9c a2 「완납 기록을 불러오지 못했어요」, F9d a1 「끝난 약속을⏎불러오지 못했어요」),
// 없는 약속이나 남의 약속이면 F9e a2 「이 약속은⏎볼 수 없어요」(F9c 에는 피그마가 없어 같은 글).
// 피그마 12.20 F9c 2362:961, F9e 2370:1105, 2370:1144, F9d 2366:368. 덮개를 눌러도 닫지 않는다(빈 틀만 남지 않게, 약속 상세 DetailFallback 과 같음).
// 앱바 뒤로(onBack)는 읽은 뒤의 화면과 같은 곳으로 간다(F9c, F9e 는 goBackOrHome, F9d 는 목록의 뒤로). 알림창 버튼은 홈이나 목록 그대로.
// RoleRoute(src/ui)의 fallback 으로도 쓴다.

import { router } from 'expo-router';
import { View } from 'react-native';

import { isApiError } from '@/api/client';
import { CANNOT_SEE_CODES } from '@/domain/cannotSee';
import { Otter, type OtterPose } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import type { RoleFallbackProps } from '@/ui/RoleRoute';
import { Sheet } from '@/ui/Sheet';
import { StepCard } from '@/ui/StepCard';
import { size } from '@/ui/theme';

import { styles } from './ClosedFallback.styles';
import { goClosedList } from './hooks/useClosedLinks';

export type ClosedScreen = 'F9c' | 'F9d' | 'F9e';

const goHome = () => router.dismissTo('/(tabs)/home');

/** 화면마다 앱바 제목, 빈 틀 말풍선 폭, 수달, 판 머리, 빈 덩어리 높이(피그마 빈 틀) */
const FRAME: Record<ClosedScreen, { title: string; bubble: number; otter: OtterPose; header: { index: number; total: number; title: string } | null; block: number }> = {
  F9c: { title: '완납', bubble: 205, otter: 'peek', header: { index: 1, total: 3, title: '모두 받았어요' }, block: 523 },
  F9d: { title: '끝난 약속 보기', bubble: 167, otter: 'glassesRead', header: { index: 1, total: 2, title: '끝난 약속 목록' }, block: 416 },
  F9e: { title: '끝난 약속 상세', bubble: 205, otter: 'glassesRead', header: null, block: 416 },
};

/** a1 읽기 실패 글(화면마다 피그마) */
const FAILED: Record<ClosedScreen, { title: string; secondary: { label: string; onPress: () => void } }> = {
  F9c: { title: '완납 기록을 불러오지 못했어요', secondary: { label: '홈으로', onPress: goHome } },
  F9d: { title: '끝난 약속을\n불러오지 못했어요', secondary: { label: '홈으로', onPress: goHome } },
  F9e: { title: '약속을\n불러오지 못했어요', secondary: { label: '끝난 약속 목록', onPress: goClosedList } },
};

/** F9c 빌린 사람 첫 판 머리(판이 둘). 빈 틀과 화면이 같이 쓴다 */
export const PAID_BORROWER_HEADER = { index: 1, total: 2, title: '모두 갚았어요' };

type Props = RoleFallbackProps & { screen: ClosedScreen; header?: { index: number; total: number; title: string } | null; onBack: () => void };

export function ClosedFallback({ error, onRetry, retrying, screen, header, onBack }: Props) {
  const frame = FRAME[screen];
  const code = isApiError(error) ? error.code : undefined;
  const cannotSee = code !== undefined && CANNOT_SEE_CODES.has(code);
  const failed = error !== null && error !== undefined && !cannotSee;
  const plateHeader = header === undefined ? frame.header : header;
  return (
    <Page title={frame.title} onBack={onBack}>
      <View style={styles.body} accessible accessibilityLabel={error ? undefined : '불러오는 중이에요'}>
        <View style={styles.head}>
          <View style={[styles.bubble, { width: frame.bubble }]}>
            <View style={styles.lineLabel} />
            <View style={styles.line1} />
            <View style={styles.line2} />
          </View>
          <View style={styles.otter}>
            <Otter pose={frame.otter} place="center" width={size.otterHand} />
          </View>
        </View>
        {plateHeader ? (
          <StepCard header={plateHeader}>
            <View style={styles.titleBar} />
            <View style={[styles.block, { height: frame.block }]} />
          </StepCard>
        ) : (
          <View style={styles.plate}>
            <View style={styles.titleBar} />
            <View style={[styles.block, { height: frame.block }]} />
          </View>
        )}
      </View>
      <Sheet
        visible={failed}
        tone="warn"
        title={FAILED[screen].title}
        body="연결을 확인하고 다시 불러와 주세요."
        primary={{ label: '다시 불러오기', onPress: onRetry, busy: retrying }}
        secondary={FAILED[screen].secondary}
        onClose={() => undefined}
      />
      <Sheet
        visible={cannotSee}
        tone="warn"
        title={'이 약속은\n볼 수 없어요'}
        body="약속한 두 사람만 볼 수 있어요"
        primary={{ label: '홈으로', onPress: goHome }}
        onClose={() => undefined}
      />
    </Page>
  );
}
