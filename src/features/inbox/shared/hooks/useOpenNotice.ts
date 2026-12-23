// 알림을 누르면 읽음을 보내고, 약속을 새로 읽어 갈 곳을 연다. 주인 탁유진(16번)
// 갈 곳은 domain/inboxOpen.ts 가 고른다. 읽음은 기다리지 않고, 실패해도 이동을 막지 않는다.
// 여는 동안 다른 줄을 눌러도 하나만 열리고, 읽는 사이 이 화면을 떠났거나 계정이 바뀌었으면 열지 않는다.

import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { contractKeys, getContract, getInstallments } from '@/api/contract';
import { useReadNotice } from '@/api/notice';
import { getTransfer } from '@/api/repay';
import { isHelperNotice } from '@/domain/inbox';
import { contractIdOf, contractPageHref, endedHref, isNewestRepaid, needsInstallments, noticeTarget, transferIdOf, type NoticeHref, type NoticeTarget } from '@/domain/inboxOpen';
import { sessionGeneration } from '@/lib/session';
import type { Notice } from '@/types';
import { toast } from '@/ui/toast';

/** 읽지 못한 것은 null(noticeTarget 이 약속 상세로 보낸다) */
const orNull = <T>(reading: Promise<T>): Promise<T | null> => reading.catch(() => null);

/** 누른 순간의 약속, 송금, 회차를 읽어 갈 곳을 정한다. 약속과 회차는 캐시에도 담아 여는 화면이 바로 그린다 */
async function findTarget(client: QueryClient, notice: Notice, loaded: readonly Notice[]): Promise<NoticeTarget> {
  const fresh = { staleTime: 0, networkMode: 'always' } as const;
  const readContract = (id: number) => orNull(client.fetchQuery({ queryKey: contractKeys.detail(id), queryFn: () => getContract(id), ...fresh }));
  const readInstallments = (id: number) => orNull(client.fetchQuery({ queryKey: contractKeys.installments(id), queryFn: () => getInstallments(id), ...fresh }));

  const newestRepaid = isNewestRepaid(notice, loaded);
  if (isHelperNotice(notice)) return noticeTarget(notice, { contract: null, transfer: null, installments: null, newestRepaid });
  const transferId = transferIdOf(notice);
  const known = contractIdOf(notice);
  const [transfer, first] = await Promise.all([transferId === null ? null : orNull(getTransfer(transferId)), known === null ? null : readContract(known)]);
  const id = contractIdOf(notice, transfer);
  const contract = known === null && id !== null ? await readContract(id) : first;
  const installments = id !== null && needsInstallments(notice, contract, transfer) ? await readInstallments(id) : null;
  return noticeTarget(notice, { contract, transfer, installments, newestRepaid });
}

export type NoticeDialog = Extract<NoticeTarget, { kind: 'ended' | 'failed' }>;

/** loaded: 읽어 둔 모든 알림 */
export function useOpenNotice(loaded: readonly Notice[]) {
  const client = useQueryClient();
  const sendRead = useReadNotice();
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<NoticeDialog | null>(null);
  /** 같은 순간 두 번 눌러도 하나만 열리게 바로 잠근다. 다른 화면을 열었으면 돌아올 때 푼다 */
  const locked = useRef(false);
  /** 화면을 떠날 때마다 바뀐다. 그 전에 시작한 열기는 버린다 */
  const visit = useRef(0);

  useFocusEffect(
    useCallback(() => {
      locked.current = false;
      setOpeningId(null);
      setDialog(null);
      return () => {
        visit.current += 1;
      };
    }, []),
  );

  const go = (href: NoticeHref) => {
    locked.current = true;
    router.push(href);
  };

  const open = async (notice: Notice) => {
    if (locked.current) return;
    locked.current = true;
    setOpeningId(notice.notificationId);
    if (!notice.read) sendRead(notice);
    const [startedVisit, generation] = [visit.current, sessionGeneration()];
    const target = await findTarget(client, notice, loaded);
    if (startedVisit !== visit.current || generation !== sessionGeneration()) return;
    setOpeningId(null);
    if (target.kind === 'open') {
      go(target.href);
      return;
    }
    locked.current = false;
    if (target.kind === 'disconnected') toast('이어지지 않은 연결이에요', { sub: '새 약속은 홈에서 시작할 수 있어요' });
    else if (target.kind !== 'stay') setDialog(target);
    else if (transferIdOf(notice) !== null) toast('알림을 열지 못했어요', { sub: '잠시 뒤 다시 눌러 주세요' });
  };

  /** 알림창의 주 버튼: 끝난 약속 보기, 약속 보기 */
  const openFromDialog = () => {
    if (!dialog || locked.current) return;
    setDialog(null);
    go(dialog.kind === 'ended' ? endedHref(dialog.contractId) : contractPageHref(dialog.contractId));
  };

  return { open, openingId, dialog, openFromDialog, closeDialog: () => setDialog(null) };
}
