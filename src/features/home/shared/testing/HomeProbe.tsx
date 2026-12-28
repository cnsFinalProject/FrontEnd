// useHome 을 node --test 에서 돌려 보는 시험용 부품(테스트 전용, 앱이 불러오지 않음). 주인 탁유진(4.2.2)
// 테스트 도우미(connect/shared/testing/renderScreen.ts)의 가짜 react-native 에는 홈 카드 움직임(Easing)이 없어 홈 화면을 그대로 그리지 못한다.
// 그래서 홈 주소(app/(tabs)/home.tsx)가 화면을 고르고 다시 읽는 데 쓰는 값을 View 의 값으로 넘겨 테스트가 꺼내 쓴다.

import type { ComponentType } from 'react';
import { View } from 'react-native';

import { useHome } from '../useHome';

const Spot = View as unknown as ComponentType<Record<string, unknown>>;

export function HomeProbe() {
  const home = useHome();
  return <Spot probe cards={home.views?.length ?? null} firstName={home.firstName} failed={home.error !== null} refetch={home.refetch} />;
}
