// 토스트 그리는 자리. app/_layout.tsx 에 한 번(layer root), Sheet 의 Modal 안에 한 번(layer overlay), 주인 진성민
// 화면 아래(하단 탭 위)에 뜨고 2초(누를 것이 있으면 4초) 뒤 사라진다. 알림창이 열려 있으면 overlay 쪽이 그린다(toast.ts).
// 읽기 도구: 안드로이드는 accessibilityLiveRegion 으로, iOS 는 live region 이 없어 AccessibilityInfo.announceForAccessibility 로 읽어 준다.
// 개발 모드에서는 DEV 버튼(아래 72 + 높이 32)과 겹치지 않게 그 위로 올린다.

import { useEffect } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToastStore } from './toast';
import { styles } from './ToastHost.styles';
import { layout, spacing } from './theme';

type Props = {
  /** root = 앱 뿌리(알림창이 없을 때), overlay = Sheet Modal 안(알림창이 열렸을 때). 기본 root */
  layer?: 'root' | 'overlay';
};

export function ToastHost({ layer = 'root' }: Props) {
  const current = useToastStore((state) => state.current);
  const overlays = useToastStore((state) => state.overlays);
  const hide = useToastStore((state) => state.hide);
  const insets = useSafeAreaInsets();
  const mine = layer === 'root' ? overlays === 0 : overlays > 0;

  // 시간 재기와 iOS 읽어 주기는 뿌리 쪽 하나만 한다(알림창 안 ToastHost 와 두 번 하지 않게)
  useEffect(() => {
    if (!current || layer !== 'root') return;
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility([current.message, current.sub].filter(Boolean).join(', '));
    const id = setTimeout(() => hide(current.id), current.duration);
    return () => clearTimeout(id);
  }, [current, hide, layer]);

  if (!current || !mine) return null;
  const devLift = __DEV__ ? spacing.dialog + spacing.s : 0;
  const act = current.action;
  return (
    <View pointerEvents="box-none" style={[styles.root, { bottom: insets.bottom + layout.toastBottom + devLift }]}>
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
