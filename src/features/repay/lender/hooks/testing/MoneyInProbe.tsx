// useMoneyInData 를 node --test 에서 돌려 보는 시험용 부품(테스트 전용, 앱이 불러오지 않음). 주인 탁유진(4.5.2, PR #65 리뷰)
// 테스트 도우미(connect/shared/testing/renderScreen.ts)는 react-native 부품을 받은 값만 기록하는 가짜로 바꾼다.
// 그래서 훅이 돌려준 값 가운데 들어옴 화면(F5bMoneyIn)이 무엇을 그릴지 고르는 데 쓰는 것을 View 의 값으로 넘겨 테스트가 꺼내 쓴다.

import type { ComponentType } from 'react';
import { View } from 'react-native';

import { isApiError } from '@/api/client';
import type { Contract } from '@/types';

import { useMoneyInData } from '../useMoneyInData';

const Spot = View as unknown as ComponentType<Record<string, unknown>>;

export function MoneyInProbe({ contract }: { contract: Contract }) {
  const data = useMoneyInData(contract);
  // 화면은 이 순서로 고른다: blocked 면 a2, nothingPaid 면 약속 상세로, view 가 없으면 빈 틀이나 a1(failed), 있으면 이번에 받은 회차(label)
  return (
    <Spot
      probe
      blocked={isApiError(data.blocked) ? data.blocked.code : null}
      nothingPaid={data.nothingPaid}
      label={data.view?.money.label ?? null}
      failed={data.installments.isError}
    />
  );
}
