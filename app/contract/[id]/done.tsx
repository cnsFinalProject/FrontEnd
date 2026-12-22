// 끝난 약속, 주인 탁유진(13번), F9c 완납(?view=paid), F9e 끝난 약속 상세(기본)
// 주소 /contract/1301/done, /contract/1301/done?view=paid. 약속 번호와 보기 값만 주소에 있다(이름, 금액, 문서 번호는 넣지 않음).
// 무엇을 그릴지는 DoneRoute 가 약속 상태와 회차로 고른다(features/done/shared/DoneRoute, 결정 1, 18).
// 개발 모드 목업에서만 주소 값 devState 로 피그마 상태를 연다(F9c: b1, b2, a1, a2 / F9e: b4, b5, a1, a2, recent, docs/frontend.md). 실제 빌드는 무시한다.

import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { parseContractId, setClosedDevState } from '@/api/contract';
import { DoneRoute } from '@/features/done/shared/DoneRoute';

export default function DoneScreen() {
  const { id, view, devState } = useLocalSearchParams<{ id?: string; view?: string; devState?: string }>();
  const contractId = parseContractId(id);
  const paid = view === 'paid' ? 'paid' : undefined;
  // 목업 상황은 첫 읽기 전에 고른다(그린 뒤에 고르면 첫 읽기가 정본으로 나간다)
  useState(() => setClosedDevState(paid ? 'F9c' : 'F9e', devState));
  return <DoneRoute key={`${contractId ?? 'none'}-${paid ?? 'detail'}`} contractId={contractId} view={paid} />;
}
