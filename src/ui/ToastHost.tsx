// 토스트 그리는 자리. app/_layout.tsx 에 한 번만 둔다, 주인 진성민
// 화면 아래(하단 탭 위)에 뜨고 2초(누를 것이 있으면 4초) 뒤 사라진다. 읽기 도구는 나타날 때 읽는다.

import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToastStore } from './toast';
import { styles } from './ToastHost.styles';
import { layout } from './theme';

export function ToastHost() {
  const current = useToastStore((state) => state.current);
  const hide = useToastStore((state) => state.hide);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!current) return;
    const id = setTimeout(() => hide(current.id), current.duration);
    return () => clearTimeout(id);
  }, [current, hide]);

  if (!current) return null;
  const act = current.action;
  return (
    <View pointerEvents="box-none" style={[styles.root, { bottom: insets.bottom + layout.toastBottom }]}>
      <View style={styles.band} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <View style={styles.text}>
          <Text style={styles.title}>{current.message}</Text>
          {current.sub ? <Text style={styles.sub}>{current.sub}</Text> : null}
        </View>
        {act ? (
          <Pressable
            onPress={() => {
              hide(current.id);
              act.onPress();
            }}
            accessibilityRole="button"
            accessibilityLabel={act.label}
            style={styles.action}
          >
            <Text style={styles.actionText}>{act.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
