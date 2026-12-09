// 예외 상태 스위치 패널 · 주인: 진성민
// app/_layout.tsx 가 개발 모드(__DEV__)에서만 그린다. 공통 UI 부품이 나오기 전이라 기본 RN 부품만 쓴다.
// 스위치를 바꾸면 모든 쿼리를 무효화해 열린 화면이 목업을 바로 다시 불러온다.

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DEV_FLAG_LABELS, useDevState, type DevFlag } from '@/store/devState';
import { colors, fonts } from '@/ui/theme';

const FLAGS = Object.keys(DEV_FLAG_LABELS) as DevFlag[];

export function DevStatePanel() {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const state = useDevState();
  const queryClient = useQueryClient();
  const activeCount = FLAGS.filter((flag) => state[flag]).length;

  const toggle = (flag: DevFlag) => {
    state.toggle(flag);
    void queryClient.invalidateQueries();
  };
  const reset = () => {
    state.reset();
    void queryClient.invalidateQueries();
  };

  return (
    <View pointerEvents="box-none" style={[styles.root, { bottom: insets.bottom + 72, right: insets.right + 12 }]}>
      {open && (
        <View style={styles.panel}>
          <Text style={styles.title}>예외 상태 (개발용)</Text>
          {FLAGS.map((flag) => (
            <View key={flag} style={styles.row}>
              <Text style={styles.label}>{DEV_FLAG_LABELS[flag]}</Text>
              <Switch
                value={state[flag]}
                onValueChange={() => toggle(flag)}
                trackColor={{ true: colors.khaki, false: colors.line }}
                accessibilityLabel={DEV_FLAG_LABELS[flag]}
              />
            </View>
          ))}
          <Pressable onPress={reset} style={styles.reset} accessibilityRole="button">
            <Text style={styles.resetText}>모두 끄기</Text>
          </Pressable>
        </View>
      )}
      <Pressable
        onPress={() => setOpen((value) => !value)}
        style={[styles.fab, activeCount > 0 && styles.fabActive]}
        accessibilityRole="button"
        accessibilityLabel="예외 상태 스위치 열기"
      >
        <Text style={styles.fabText}>{activeCount > 0 ? `DEV ${activeCount}` : 'DEV'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', alignItems: 'flex-end', gap: 8 },
  panel: {
    width: 220,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  title: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  label: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
  reset: { marginTop: 6, alignSelf: 'flex-end', paddingVertical: 4, paddingHorizontal: 8 },
  resetText: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  fab: {
    minWidth: 44,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
    opacity: 0.75,
  },
  fabActive: { backgroundColor: colors.warning, opacity: 1 },
  fabText: { fontFamily: fonts.bold, fontSize: 12, color: colors.surface },
});
