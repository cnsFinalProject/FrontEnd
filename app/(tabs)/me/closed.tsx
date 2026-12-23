// 끝난 약속 보기, 주인 탁유진(13번), F9d
// 내 정보(F10a) 「끝난 약속 보기」와 완납(F9c), 끝난 약속 상세(F9e) 아래 버튼에서 들어온다. 목록은 API-CTR-01 scope=CLOSED.
// 약속을 누르면 끝난 약속 상세(F9e, contract/[id]/done).
// 개발 모드 목업에서만 주소 값 devState 로 피그마 상태를 연다(a1 불러오지 못함, b3 하나도 없음, docs/frontend.md). 실제 빌드는 무시한다.
// TODO(탁유진): 분업 문서에 F9d 경로가 없어 내 정보 아래에 둔다. 위치는 정해서 옮긴다

import { useLocalSearchParams } from 'expo-router';

import { F9dClosedList } from '@/features/done/shared/F9dClosedList';
import { useClosedDevState } from '@/features/done/shared/hooks/useClosedDevState';

export default function ClosedContractsScreen() {
  const { devState } = useLocalSearchParams<{ devState?: string }>();
  // 목업 상황은 첫 읽기 전에 고른다. 상황이 바뀌면 화면을 처음부터 그린다(실제 빌드는 늘 같은 값)
  const mock = useClosedDevState('F9d', devState);
  return mock === null ? null : <F9dClosedList key={mock} />;
}
