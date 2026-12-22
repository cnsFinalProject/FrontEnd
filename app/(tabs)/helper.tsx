// 상환 일정 도우미 · 주인: 탁유진(12.22 조정) · F5d
// 들어오는 값: contractId?(약속 상세·알림에서), from?('overdue')

import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { useContracts } from '@/api/contract';
import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { colors, fonts } from '@/ui/theme';

export default function HelperScreen() {
  const { contractId, from } = useLocalSearchParams<{ contractId?: string; from?: string }>();
  // 목업과 devState 가 연결됐는지 보는 임시 줄. F5d 를 만들 때 지운다.
  const contracts = useContracts();
  const mockLine = contracts.isPending
    ? '목업 불러오는 중…'
    : contracts.error
      ? `목업 오류: ${contracts.error.message}`
      : `목업 약속 ${contracts.data?.items.length ?? 0}건`;

  return (
    <ScreenPlaceholder title="F5d 상환 일정 도우미" owner="진성민">
      {contractId ? <Text style={styles.meta}>{`contractId=${contractId}${from ? ` from=${from}` : ''}`}</Text> : null}
      <Text style={styles.meta}>{mockLine}</Text>
    </ScreenPlaceholder>
  );
}

const styles = StyleSheet.create({
  meta: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
});
