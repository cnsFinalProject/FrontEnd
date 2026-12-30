// 본인인증 창 두 개(PortOneIdentityWindow, TestIdentityWindow)가 같이 쓰는 겉 틀, 주인 탁유진
// - iOS, 웹: 화면 전체 Modal(아래에서 올라옴). 웹 Esc 는 onCancel.
// - 안드로이드: Modal 을 쓰지 않고 앱 화면 위를 다 덮는 View 로 그린다(12.30 갤럭시 S24+, Expo Go: 자판이 뜨면 웹뷰가 사라짐).
//   Expo Go 의 Modal 은 화면 끝까지 그리는 창(edge-to-edge)이 아니라, 자판이 뜨면 스스로 줄고 위쪽 안전 영역이 두 번 들어간다.
//   그 안에서 Page 의 자판 피하기가 맞지 않아 웹뷰가 사라진 것으로 추정한다. 앱 화면과 같은 창에 그려 다른 화면과 같은 조건으로 맞춘다.
//   이것만으로는 앱바와 글은 남고 웹뷰 안은 여전히 하얬다. 포트원 창은 자판 피하기도 끈다(PortOneIdentityWindow 머리말). 둘 다 넣고 갤럭시 S24+ 에서 확인(12.30).
//   Modal 이 해 주던 것은 여기서 한다: 뒤로 버튼은 취소, 열 때 아래 화면의 자판 내리기, 창 이름 읽어 주기.
//   아래 화면은 이 판이 누름을 받아 눌리지 않고, 화면 읽기 도구(TalkBack)에서는 BehindIdentityWindow 가 가린다(accessibilityViewIsModal 은 iOS 전용).
//   올라오는 움직임은 넣지 않는다. 움직이는 판 안의 웹뷰가 기기에서 제대로 그려지는지 확인하지 못했다.
// - 창 자리(app/_layout.tsx)에서 뒤에 있는 토스트와 개발 스위치는 그대로 이 창 위에 보인다.

import { type ReactNode, useEffect, useEffectEvent, useSyncExternalStore } from 'react';
import { AccessibilityInfo, BackHandler, Keyboard, Modal, Platform, View } from 'react-native';

import { isIdentityWindowOpen, subscribeIdentityWindow } from '@/lib/identityWindowOpen';

import { styles } from './IdentityWindowFrame.styles';

type Props = {
  /** 화면 읽기 도구가 읽는 창 이름 */
  label: string;
  /** false 면 숨긴다(iOS 가 닫히는 움직임을 기다릴 때) */
  visible?: boolean;
  /** 안드로이드 뒤로 버튼, 웹 Esc */
  onCancel: () => void;
  /** iOS: 창이 다 닫힘 */
  onDismiss?: () => void;
  children: ReactNode;
};

export function IdentityWindowFrame({ label, visible = true, onCancel, onDismiss, children }: Props) {
  if (Platform.OS === 'android') {
    return visible ? (
      <AndroidCover label={label} onCancel={onCancel}>
        {children}
      </AndroidCover>
    ) : null;
  }
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel} onDismiss={onDismiss} accessibilityLabel={label}>
      <View style={styles.root} accessibilityViewIsModal>
        {children}
      </View>
    </Modal>
  );
}

function AndroidCover({ label, onCancel, children }: Pick<Props, 'label' | 'onCancel' | 'children'>) {
  const cancel = useEffectEvent(() => onCancel());
  useEffect(() => {
    Keyboard.dismiss();
    // 창이 떠 있는 동안 아래 화면이 뒤로 키를 다시 들으면 그쪽이 먼저 받는다. 그 화면은 isIdentityWindowOpen 을 보고 여기로 넘긴다
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      cancel();
      return true;
    });
    return () => back.remove();
  }, []);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(label);
  }, [label]);
  return <View style={styles.cover}>{children}</View>;
}

/**
 * 창 아래에 깔리는 앱 화면(app/_layout.tsx 의 뿌리 Stack)을 감싼다. 안드로이드에서 창이 열린 동안 화면 읽기 도구가 아래 화면을 읽지 않게 한다.
 * iOS 와 웹은 Modal 이 맡으므로 감싸지 않는다.
 * collapsable 을 끄지 않으면 창을 여닫을 때 이 View 가 네이티브에 생겼다 없어지며 Stack 전체를 옮겨 붙일 수 있다
 */
export function BehindIdentityWindow({ children }: { children: ReactNode }) {
  const open = useSyncExternalStore(subscribeIdentityWindow, isIdentityWindowOpen, isIdentityWindowOpen);
  if (Platform.OS !== 'android') return children;
  return (
    <View style={styles.root} collapsable={false} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}>
      {children}
    </View>
  );
}
