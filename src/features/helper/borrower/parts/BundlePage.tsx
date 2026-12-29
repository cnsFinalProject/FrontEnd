// 7j, 7k, 7l 의 화면 틀: 앱바(뒤로 + 「상환 일정 도우미」), 하단 탭 없음. 주인 탁유진(17번)
// 주소는 도우미 탭 그대로라, 보이는 동안만 하단 탭을 숨긴다(ui/tabBarHidden). 안드로이드 뒤로 키도 앱바 뒤로와 같다.

import { useFocusEffect } from 'expo-router';
import { useCallback, type ComponentProps, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, BackHandler, View, type ScrollView } from 'react-native';

import { BubbleHeader } from '@/ui/BubbleHeader';
import { Page } from '@/ui/Page';
import { useHideTabBar } from '@/ui/tabBarHidden';
import { colors, spacing } from '@/ui/theme';

import { styles } from '../../shared/parts/BundleParts.styles';

type Props = { onBack: () => void; children: ReactNode; scrollRef?: Ref<ComponentRef<typeof ScrollView>> };

export function BundlePage({ onBack, children, scrollRef }: Props) {
  useHideTabBar();
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => sub.remove();
    }, [onBack]),
  );
  return (
    <Page title="상환 일정 도우미" onBack={onBack} scrollRef={scrollRef}>
      {children}
    </Page>
  );
}

/** 7k, 7l 의 머리 말풍선. 좌우 16, 앱바 아래 10, 수달은 말풍선보다 8 아래에서 시작하고 판까지 10(피그마 7k, 7l 같음) */
export function BundleHead(props: Pick<ComponentProps<typeof BubbleHeader>, 'otter' | 'lead' | 'title'>) {
  return (
    <View style={styles.bubbleHead}>
      <BubbleHeader {...props} otterTop={spacing.s} />
    </View>
  );
}

/** 이 세 화면 사이에서 다시 읽는 동안. 같은 틀이라 앱바와 하단 탭이 깜빡이지 않는다 */
export function BundleLoading({ onBack }: Pick<Props, 'onBack'>) {
  return (
    <BundlePage onBack={onBack}>
      <BundleHead otter="peek" lead={{ kind: 'note', text: '상환 일정 도우미' }} title="불러오는 중" />
      <View style={[styles.plate, styles.loading]}>
        <ActivityIndicator color={colors.action} accessibilityLabel="불러오는 중이에요" />
      </View>
    </BundlePage>
  );
}
