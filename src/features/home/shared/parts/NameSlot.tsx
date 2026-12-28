// 홈 카드 왼쪽 118x46 자리: 이름 알약(이름 첫 글자 원 + 이름) ↔ 상태 알약이 위로 밀며 번갈아 보인다. 주인 탁유진
// 디자인 규칙 3.7: translateY 100% → 0, 0.45초, cubic-bezier(.3,.7,.2,1), 투명도 같이.
// 상대가 아직 없으면(QR 을 띄우고 아무도 안 찍음) 상태 알약만. 「동작 줄이기」면 바꾸지 않고, 연체면 상태 알약, 아니면 이름 알약을 둔다.
// 읽기 도구에는 숨긴다(감싼 카드가 이름과 상태를 한 번에 읽는다).

import { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Text, View } from 'react-native';

import { callName } from '@/domain/people';
import type { StatusPillView } from '@/domain/homeCards';
import type { Role } from '@/types';
import { Avatar } from '@/ui/Avatar';
import { StatusPill } from '@/ui/StatusPill';
import { size } from '@/ui/theme';

import { styles } from './NameSlot.styles';

type Props = {
  role: Role;
  name: string | null;
  pill: StatusPillView;
  /** 박자(usePillPhase). true 면 상태 알약 차례 */
  showStatus: boolean;
  reduceMotion: boolean;
};

/** 위로 미는 움직임. 주 버튼의 돌아가는 단어(useWordRoll)도 같은 빠르기를 쓴다 */
export const SLIDE_UP = { duration: 450, easing: Easing.bezier(0.3, 0.7, 0.2, 1), useNativeDriver: Platform.OS !== 'web' };

export function NameSlot({ role, name, pill, showStatus, reduceMotion }: Props) {
  const wantStatus = name === null || (reduceMotion ? pill.tone === 'overdue' : showStatus);
  const shown: 'name' | 'status' = wantStatus ? 'status' : 'name';
  // 1 = 바뀜이 끝남(지금 차례 알약만 보임). 바뀔 때 0 에서 1 로 움직인다
  const [progress] = useState(() => new Animated.Value(1));
  const previous = useRef(shown);

  // 그리기 전에 0 으로 돌려 놓아야 새 알약이 한 번 번쩍 보이지 않는다
  useLayoutEffect(() => {
    if (previous.current === shown) {
      // 동작 줄이기가 바뀌어 다시 돈 경우: 멈춘 바뀜이 반쯤 남지 않게 끝난 모습으로
      progress.setValue(1);
      return;
    }
    previous.current = shown;
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, ...SLIDE_UP });
    animation.start();
    return () => animation.stop();
  }, [shown, reduceMotion, progress]);

  const enter = {
    opacity: progress,
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [size.namePill, 0] }) }],
  };
  const leave = {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -size.namePill] }) }],
  };

  return (
    <View style={styles.slot} aria-hidden>
      {name !== null ? (
        <Animated.View style={[styles.layer, shown === 'name' ? enter : leave]}>
          <View style={styles.namePill}>
            <Avatar name={callName(name)} size="md" />
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
          </View>
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.layer, shown === 'status' ? enter : leave]}>
        <StatusPill role={role} tone={pill.tone} front={pill.front} back={pill.back} />
      </Animated.View>
    </View>
  );
}
