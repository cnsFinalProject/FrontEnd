// 끝난 약속 보기, 주인 탁유진, F9d
// 내 정보(F10a) 「끝난 약속 보기」에서 들어온다(피그마 1208). 목록은 useContracts('CLOSED').
// 약속을 누르면 끝난 약속 상세(F9e, contract/[id]/done).
// TODO(탁유진): 분업 문서에 F9d 경로가 없어 내 정보 아래에 임시로 둔다. 위치는 정해서 옮긴다

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { BackToMe } from '@/features/me/parts/BackToMe';

export default function ClosedContractsScreen() {
  return (
    <ScreenPlaceholder title="F9d 끝난 약속 보기" owner="탁유진">
      <BackToMe />
    </ScreenPlaceholder>
  );
}
