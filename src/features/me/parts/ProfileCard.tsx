// F10a 프로필 카드: 이름 원 + 이름 + 아이디, 줄 아래 「주계좌 모의은행 110-***-482910」, 주인 탁유진
// 12.10 F10a 1649:34 프로필 카드(366x150 r24 금색). F10b 에서 주계좌를 바꾸면 새 계좌가 여기 보인다(F-USR-11).
// 내 정보를 못 불러왔으면 「다시 불러오기」. 계좌번호는 서버가 가린 값 그대로.

import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { accountLine } from '@/domain/me';
import { callName } from '@/domain/people';
import type { Me } from '@/types';
import { initialOf } from '@/ui/Avatar';
import { colors } from '@/ui/theme';

import { styles } from './ProfileCard.styles';

type Props = {
  me: Me | undefined;
  loading: boolean;
  onRetry: () => void;
};

export function ProfileCard({ me, loading, onRetry }: Props) {
  if (!me) {
    return (
      <View style={[styles.root, styles.center]}>
        {loading ? (
          <ActivityIndicator color={colors.action} accessibilityLabel="내 정보를 불러오는 중" />
        ) : (
          <>
            <Text style={styles.error}>내 정보를 불러오지 못했어요</Text>
            <Pressable onPress={onRetry} accessibilityRole="button" style={({ pressed }) => [styles.retry, pressed && styles.pressed]}>
              <Text style={styles.retryLabel}>다시 불러오기</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }
  const account = me.primaryAccount;
  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <View style={styles.avatar} aria-hidden>
          <Text style={styles.initial}>{initialOf(callName(me.name))}</Text>
        </View>
        <View style={styles.names}>
          <Text style={styles.name}>{me.name}</Text>
          <Text style={styles.loginId}>{me.loginId}</Text>
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.accountRow} accessible accessibilityLabel={`주계좌, ${account ? accountLine(account) : '아직 없어요'}`}>
        <Text style={styles.accountLabel}>주계좌</Text>
        <Text style={styles.accountValue}>{account ? accountLine(account) : '아직 없어요'}</Text>
      </View>
    </View>
  );
}
