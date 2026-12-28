// 약속 상세 판 「약속 상세」: 상태 타일, (날짜 알림을 못 읽었으면 다시 불러오기), 약속 카드, 다음 회차, 회차 원장, (빌린 사람은 도우미), 차용증. 주인 탁유진
// 피그마 12.18 F5a 2204:44, 12.19 F5c 2243:1578. 판 머리줄은 배지 + 「약속 상세」만 두고 「1 / 4」는 그리지 않는다
// (피그마의 n / N 은 긴 화면의 구역 수라서 앱 한 화면에는 맞지 않음).

import type { ReactNode } from 'react';

import type { StateTileView } from '@/domain/contractDetail';
import { NOTES_READ_FAILED } from '@/domain/overdue';
import { RetryTile } from '@/features/done/shared/parts/ClosedParts';
import type { Role } from '@/types';
import { StepCard } from '@/ui/StepCard';

import type { useDetailData } from '../hooks/useDetailData';
import type { useDetailLinks } from '../hooks/useDetailLinks';
import { InstallmentLedger } from './InstallmentLedger';
import { LinkTile } from './LinkTile';
import { NextDueTile } from './NextDueTile';
import { PeerHeader } from './PeerHeader';
import { StateTile } from './StateTile';

type Props = {
  role: Role;
  peerName: string | null;
  view: NonNullable<ReturnType<typeof useDetailData>['view']>;
  links: ReturnType<typeof useDetailLinks>;
  /** 날짜 알림을 못 읽었을 때(useDetailData). 없으면 null */
  notesRetry: ReturnType<typeof useDetailData>['notesRetry'];
  /** 회차 원장과 차용증 사이(빌린 사람의 도우미 타일) */
  extra?: ReactNode;
};

/** 상태 타일 배지가 여는 곳 */
function tileLink(link: StateTileView['link'], links: Props['links']): (() => void) | undefined {
  if (!link) return undefined;
  if (link.to === 'receivedChange') return () => links.review(link.requestId);
  return link.to === 'overdue' ? links.overdue : links.change;
}

export function DetailPlate({ role, peerName, view, links, notesRetry, extra }: Props) {
  return (
    <StepCard header={{ index: 1, title: '약속 상세' }}>
      {view.tiles.map((tile) => (
        <StateTile key={tile.tag + tile.title} view={tile} onLink={tileLink(tile.link, links)} />
      ))}
      {notesRetry ? <RetryTile title={NOTES_READ_FAILED} onRetry={notesRetry.onRetry} retrying={notesRetry.retrying} /> : null}
      <PeerHeader role={role} peerName={peerName} card={view.card} barNotes={view.barNotes} />
      {view.next ? <NextDueTile role={role} next={view.next} quota={view.quota} /> : null}
      <InstallmentLedger rows={view.rows} onReceipt={(row) => links.receipt(row.label)} />
      {extra}
      <LinkTile
        icon="document"
        title="차용증"
        code={view.documentNo}
        lines={[view.documentNote]}
        action="보기 ›"
        actionLabel="차용증 보기"
        onPress={links.document}
      />
    </StepCard>
  );
}
