// 아직 안 만든 화면 자리 · 주인: 진성민
// 화면 번호와 주인만 보여 준다. 화면을 만들면 이 부품을 지운다.

import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoundBackButton } from '@/ui/RoundBackButton';
import { colors, layout, spacing, typography } from '@/ui/theme';

type Props = {
  /** 예: 'F1e 홈' */
  title: string;
  /** 예: '탁유진' */
  owner: string;
  children?: ReactNode;
};

/** 온 곳이 없으면(주소로 바로 열었을 때) 홈으로 */
function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/home');
}

export function ScreenPlaceholder({ title, owner, children }: Props) {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.bar}>
        <RoundBackButton onPress={goBack} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title}>{`${title} — ${owner}`}</Text>
        <Text style={styles.hint}>아직 만들지 않은 화면</Text>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  bar: { height: layout.appBar, justifyContent: 'center', alignItems: 'flex-start', paddingHorizontal: layout.appBarX },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.gutter, gap: spacing.s },
  title: { ...typography.title, color: colors.ink, textAlign: 'center' },
  hint: { ...typography.body, color: colors.muted },
});
