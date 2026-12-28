// F5d b2 지금 일정으로 갚을 수 있음(12.22 2444:1736). 요청안을 만들지 않고 약속마다 다음 갚는 날만 보인다. 주인 탁유진
// 「도윤님 약속 보기」는 갚는 날이 가장 가까운 약속의 상세로 간다.

import { dueItem, nextPayLead, pickRow } from '@/domain/helper';
import { peerCall } from '@/domain/contractDetail';
import type { AssistantLatest } from '@/types';
import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';

import type { HelperData } from './hooks/useHelperData';
import { ContractRows } from './parts/ContractRows';
import { HelperFrame } from './parts/HelperFrame';
import { CenterNote, Footer, Stack, Tile } from './parts/HelperTiles';

type Props = { data: HelperData; latest: AssistantLatest; tabSpace: number; onOpen: (contractId: number) => void };

export function B2Fine({ data, latest, tabSpace, onOpen }: Props) {
  const { contracts } = latest;
  const dueOf = (id: number) => dueItem(data.listOf(id)?.installments ?? [])?.dueDate;
  const nearest = [...contracts].sort((a, b) => (dueOf(a.contractId) ?? '9').localeCompare(dueOf(b.contractId) ?? '9'))[0];
  return (
    <HelperFrame
      bubble={{ lead: nextPayLead(contracts.map((item) => dueOf(item.contractId))), title: '지금 일정으로\n갚을 수 있어요' }}
      pose="handsUp"
      tabSpace={tabSpace}
      footer={
        <Footer>
          <Button label={`${peerCall(nearest.lenderName)} 약속 보기`} onPress={() => onOpen(nearest.contractId)} />
        </Footer>
      }
    >
      <StepCard header={{ title: '내가 빌린 약속' }}>
        <Stack>
          <Tile>
            <ContractRows rows={contracts.map((item) => pickRow(item, data.listOf(item.contractId), data.detailOf(item.contractId)))} fine />
          </Tile>
          <CenterNote text={'갚는 날 7, 5, 3, 1일 전에\n모자라면 알려 드릴게요'} />
        </Stack>
      </StepCard>
    </HelperFrame>
  );
}
