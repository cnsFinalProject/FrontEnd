// 화면 틀: 앱바(원형 뒤로 + Jua 21 제목) + 진행바 자리 + 스크롤 본문 + 아래 고정 영역(선택), 주인 진성민
// 12.15 결: 주 버튼은 판 바로 아래 흐름에 둔다(children 안). footer 는 아래 고정이 꼭 필요한 화면만.
// onBack 을 안 주면 돌아갈 화면이 있을 때만 router.back(), 없으면 뒤로 버튼을 숨긴다.
// 키보드: KeyboardAvoidingView 로 본문과 아래 고정 영역을 키보드 위로 올린다. Expo 58 안드로이드는 화면 끝까지 그리기(edge-to-edge)라
// 창이 줄지 않아 iOS 와 같이 padding 으로 올린다(실기기 확인 전). 웹은 브라우저에 맡긴다.
// 스크롤을 끌면 키보드가 내려가고, 키보드가 떠 있어도 버튼은 한 번에 눌린다(keyboardShouldPersistTaps).

import { useRouter } from 'expo-router';
import { useEffect, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Keyboard, KeyboardAvoidingView, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styles } from './Page.styles';
import { RoundBackButton } from './RoundBackButton';
import { spacing } from './theme';

type Props = {
  /** 하려는 일 짧게(괄호, 역할 표기 없이). 예: 「서명 전 안전 확인」 */
  title: string;
  onBack?: () => void;
  /** 앱바 아래 진행바. 보통 <StepProgress /> */
  progress?: ReactNode;
  children: ReactNode;
  /** 아래 고정 영역(선택) */
  footer?: ReactNode;
  /** false 면 스크롤 없이 그린다(본문이 스스로 스크롤할 때) */
  scroll?: boolean;
  /** 본문 스크롤을 화면이 움직일 때(F4a 답을 고르면 다음 질문으로) */
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  /** 본문 스크롤 위치(F4c 원문을 끝까지 내렸는지). 주면 0.1초마다 한 번쯤 알린다 */
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** 본문 스크롤 칸의 높이와 안에 든 내용의 높이. onScroll 과 같이 lib/useNearEnd 가 끝 가까이인지 볼 때(F9d 이어 읽기) */
  onLayout?: (event: LayoutChangeEvent) => void;
  onContentSizeChange?: (width: number, height: number) => void;
  /** false 면 본문 스크롤을 멈춘다(F4c 손서명칸에 그리는 동안). 기본 true */
  scrollEnabled?: boolean;
  /** false 면 키보드가 떠도 본문과 footer 를 올리지 않는다(안드로이드 포트원 웹뷰는 자판을 스스로 피함, 탁유진 12.30 더함). 기본 true */
  avoidKeyboard?: boolean;
};

/** 키보드가 떠 있는지. iOS 는 뜨기 시작할 때(will), 안드로이드는 뜬 뒤(did) 알려 준다 */
function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

export function Page({ title, onBack, progress, children, footer, scroll = true, scrollRef, onScroll, onLayout, onContentSizeChange, scrollEnabled = true, avoidKeyboard = true }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // 키보드가 떠 있으면 아래 안전 영역(홈 막대)은 키보드 뒤라 footer 아래 여백에서 뺀다
  const keyboardShown = useKeyboardShown();
  const bottomInset = keyboardShown ? 0 : insets.bottom;
  const back = onBack ?? (router.canGoBack() ? () => router.back() : undefined);

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={styles.appBar}>
        {back ? <RoundBackButton onPress={back} /> : null}
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {progress ? <View style={styles.progress}>{progress}</View> : null}
      <KeyboardAvoidingView style={styles.scroll} behavior={Platform.OS === 'web' ? undefined : 'padding'} enabled={avoidKeyboard}>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={[styles.content, !footer && { paddingBottom: spacing.gutter + insets.bottom }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            onScroll={onScroll}
            scrollEventThrottle={onScroll ? 100 : undefined}
            onLayout={onLayout}
            onContentSizeChange={onContentSizeChange}
            scrollEnabled={scrollEnabled}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.scroll, !footer && { paddingBottom: insets.bottom }]}>{children}</View>
        )}
        {footer ? <View style={[styles.footer, { paddingBottom: spacing.gutter + bottomInset }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </View>
  );
}
