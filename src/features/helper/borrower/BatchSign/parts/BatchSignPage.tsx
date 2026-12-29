// 묶음 서명 화면 틀: 앱바 「새 차용증 서명」과 진행바. 안드로이드 뒤로 키도 앱바 뒤로와 같다(7m ReceivedPage 와 같은 틀). 주인 탁유진(27번)

import { useFocusEffect } from 'expo-router';
import { useCallback, type ComponentProps } from 'react';
import { BackHandler } from 'react-native';

import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';

export const BATCH_SIGN_TITLE = '새 차용증 서명';
const STEPS = ['새 차용증', '원문 읽기', '본인 확인'] as const;
/** 진행바에서 지금 칸 */
export const BATCH_SIGN_STEP = { list: 0, read: 1, verify: 2 } as const;

type Props = Pick<ComponentProps<typeof Page>, 'children' | 'scrollRef' | 'onScroll'> & {
  step: (typeof BATCH_SIGN_STEP)[keyof typeof BATCH_SIGN_STEP];
  onBack: () => void;
};

export function BatchSignPage({ step, onBack, children, ...scroll }: Props) {
  useFocusEffect(
    useCallback(() => {
      const listening = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => listening.remove();
    }, [onBack]),
  );
  return (
    <Page title={BATCH_SIGN_TITLE} onBack={onBack} progress={<StepProgress steps={STEPS} current={step} />} {...scroll}>
      {children}
    </Page>
  );
}
