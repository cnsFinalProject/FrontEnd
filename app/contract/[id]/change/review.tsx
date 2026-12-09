// 받은 변경 제안에 답하기 · 주인: 진성민 · 7b (받는 쪽 확인, 피그마 1208 「7b 받은 변경 제안에 답하기」)
// 알림함의 변경 요청 알림에서 들어온다. 들어오는 값: id, requestId
// s1 「…님 제안 수락하기」 → 알림창 a1 → s3 새 차용증 서명, 「이번 제안 거절」 → s2

import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { colors, fonts } from '@/ui/theme';

export default function ChangeReviewScreen() {
  const { id, requestId } = useLocalSearchParams<{ id: string; requestId?: string }>();
  return (
    <ScreenPlaceholder title="7b 받은 변경 제안에 답하기" owner="진성민">
      <Text style={styles.meta}>{`id=${id}${requestId ? ` requestId=${requestId}` : ''}`}</Text>
    </ScreenPlaceholder>
  );
}

const styles = StyleSheet.create({
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
});
