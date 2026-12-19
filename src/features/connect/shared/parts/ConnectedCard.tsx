// 비대면 연결됨 판(3 / 3): F2b s3 이 쓰고 F2c s3(4.3.3)도 같이 쓴다, 두 역할. 주인 진성민
// 피그마 1208 프론트 F2b s3 「이제 이하린님이 조건을 작성중이에요」 + 「홈에서 기다리기」(빌려주는 사람),
// F2c s3 「이제 내가 조건을 쓸 차례예요」 + 「조건 쓰기」(빌리는 사람). 첫 제안은 늘 빌리는 사람(API-CTR-13).

import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { HomeIcon, PencilIcon } from './ConnectIcons';
import { NonFaceCard } from './NonFaceCard';

type Props = {
  /** 실명 전체 「이하린」 */
  peerName: string;
  /** 내가 조건을 쓸 차례(빌리는 사람) */
  write: boolean;
  /** 「18:40」(connectedAt), 없으면 줄을 숨김 */
  clock: string | null;
  onHome: () => void;
  onWrite: () => void;
};

export function ConnectedCard({ peerName, write, clock, onHome, onWrite }: Props) {
  return (
    <StepCard header={{ index: 3, total: 3, title: '연결됨', done: true }} title={`${peerName}님과\n연결됐어요`}>
      <NonFaceCard
        icon={<PencilIcon size={size.icon + 4} color={colors.surface} />}
        // 피그마 글 「작성중이에요」는 띄어쓰기를 고쳐 쓴다(F2a s5 와 같게)
        title={write ? '이제 내가\n조건을 쓸 차례예요' : `이제 ${peerName}님이\n조건을 작성 중이에요`}
        time={{ label: '연결', value: clock }}
      />
      {write ? (
        <Button label="조건 쓰기" icon={<PencilIcon size={size.icon - 4} color={colors.surface} />} onPress={onWrite} />
      ) : (
        <Button kind="white" label="홈에서 기다리기" icon={<HomeIcon size={size.icon} color={colors.action} />} onPress={onHome} />
      )}
    </StepCard>
  );
}
