// useMemoryDelete 를 node --test 에서 돌려 보는 시험용 부품(테스트 전용, 앱이 불러오지 않음). 주인 탁유진(4.5.1, PR #61 리뷰)
// 테스트 도우미(connect/shared/testing/renderScreen.ts)는 react-native 부품을 받은 값만 기록하는 가짜로 바꾼다.
// 그래서 훅이 돌려준 값과 s3 구역 열고 닫기(setOpen)를 View 의 값으로 넘겨 테스트가 꺼내 쓴다.

import { type ComponentType, useState } from 'react';
import { View } from 'react-native';

import { useMemoryDelete } from '../useMemoryDelete';

const Spot = View as unknown as ComponentType<Record<string, unknown>>;

export function MemoryDeleteProbe() {
  const [open, setOpen] = useState(true);
  const removal = useMemoryDelete(open);
  return <Spot probe hide={removal.hide} hidden={removal.hidden} setOpen={setOpen} />;
}
