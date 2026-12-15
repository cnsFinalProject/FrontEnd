// 화면 틀: 앱바(원형 뒤로 + Jua 21 제목) + 진행바 자리 + 스크롤 본문 + 아래 고정 영역(선택), 주인 진성민
// 12.15 결: 주 버튼은 판 바로 아래 흐름에 둔다(children 안). footer 는 아래 고정이 꼭 필요한 화면만.
// onBack 을 안 주면 돌아갈 화면이 있을 때만 router.back(), 없으면 뒤로 버튼을 숨긴다.

import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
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
};

export function Page({ title, onBack, progress, children, footer, scroll = true }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
      {scroll ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, !footer && { paddingBottom: spacing.gutter + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.scroll, !footer && { paddingBottom: insets.bottom }]}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: spacing.gutter + insets.bottom }]}>{footer}</View> : null}
    </View>
  );
}
