// 알림을 누르면 약속을 새로 읽어 갈 곳을 열고, 열린 뒤 읽음을 보낸다(F-NTF-06). 주인 탁유진(16번)
// 갈 곳은 domain/inboxOpen.ts 가 고른다. 읽음은 기다리지 않고, 실패해도 이동을 막지 않는다. 연결이나 서버 오류로 볼 것을 못 읽었으면 안 읽음으로 남긴다.
// 내 계정 알림(PIN 잠김, 다른 휴대폰 로그인)은 알림창이 열리면 읽음이다. PIN 은 누른 순간의 내 정보(API-USR-19)로 아직 잠겨 있는지 본다.
// 여는 동안 다른 카드를 눌러도 하나만 열리고, 읽는 사이 이 화면을 떠났거나 계정이 바뀌었으면 열지 않는다.

import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { isApiError } from '@/api/client';
import { refreshAfterChange } from '@/api/change';
import { contractKeys, getContract, getInstallments } from '@/api/contract';
import { useReadNotice } from '@/api/notice';
import { getTransfer } from '@/api/repay';
import { getMe, userKeys } from '@/api/user';
import { cannotSeeError } from '@/domain/cannotSee';
import { accountNotice, isHelperNotice } from '@/domain/inbox';
import { contractIdOf, contractPageHref, endedHref, needsInstallments, noticeTarget, repayPageHref, transferIdOf, type NoticeHref, type NoticeTarget } from '@/domain/inboxOpen';
import { sessionGeneration } from '@/lib/session';
import type { Notice } from '@/types';
import { toast } from '@/ui/toast';

/** 다시 읽어도 같은 답인지: 볼 수 없는 약속(약속 상세가 「이 약속을 볼 수 없어요」를 띄우는 코드와 같다), 없는 송금 */
const isGone = (error: unknown): boolean => cannotSeeError(error) || (isApiError(error) && error.code === 'TRANSFER_NOT_FOUND');

/** failed: 연결이나 서버 오류라 다시 하면 읽힐 수 있음. 볼 수 없는 것, 없는 것은 data 만 null */
type Read<T> = { data: T | null; failed: boolean };
const NOT_ASKED = { data: null, failed: false };

/** 읽지 못한 것은 null(noticeTarget 이 약속 상세로 보낸다) */
const settle = <T>(reading: Promise<T>): Promise<Read<T>> =>
  reading.then(
    (data) => ({ data, failed: false }),
    (error: unknown) => ({ data: null, failed: !isGone(error) }),
  );

/** missed: 약속, 송금, 꼭 볼 회차, 내 정보 가운데 하나를 연결이나 서버 오류로 못 읽어, 알림이 말하는 것을 못 보여 줬을 수 있음 */
type Found = { target: NoticeTarget; missed: boolean };

/**
 * 누른 뒤에 떠난 내 정보. 이미 돌던 읽기는 PIN 이 잠기기 전의 답일 수 있어 버리고 새로 읽는다(useRereadClosedLists 와 같은 까닭).
 * silent 로 버려, 그 읽기를 기다리던 다른 화면도 오류 없이 새 답을 받는다. 멈추기를 기다리지 않고 바로 이어 읽어야 한다
 */
function readMeNow(client: QueryClient) {
  void client.cancelQueries({ queryKey: userKeys.me, exact: true }, { silent: true });
  return client.fetchQuery({ queryKey: userKeys.me, queryFn: getMe, staleTime: 0, networkMode: 'always' });
}

/** 누른 순간의 약속, 송금, 회차를 읽어 갈 곳을 정한다. 약속과 회차는 캐시에도 담아 여는 화면이 바로 그린다 */
async function findTarget(client: QueryClient, notice: Notice): Promise<Found> {
  const fresh = { staleTime: 0, networkMode: 'always' } as const;
  const readContract = (id: number) => settle(client.fetchQuery({ queryKey: contractKeys.detail(id), queryFn: () => getContract(id), ...fresh }));
  const readInstallments = (id: number) => settle(client.fetchQuery({ queryKey: contractKeys.installments(id), queryFn: () => getInstallments(id), ...fresh }));

  const account = accountNotice(notice);
  if (account || isHelperNotice(notice)) {
    const me = account === 'pin' ? (await settle(readMeNow(client))).data : null;
    return { target: noticeTarget(notice, { contract: null, transfer: null, installments: null, pinLocked: me?.pinLocked }), missed: account === 'pin' && me === null };
  }
  const transferId = transferIdOf(notice);
  const known = contractIdOf(notice);
  // 새 일정으로 바뀜: 약속만 새로 읽으면 여는 화면의 회차가 옛것일 수 있다
  if (notice.type === 'CHANGE_APPLIED' && known !== null) refreshAfterChange(client, known);
  const [sent, first] = await Promise.all([transferId === null ? NOT_ASKED : settle(getTransfer(transferId)), known === null ? NOT_ASKED : readContract(known)]);
  const transfer = sent.data;
  const id = contractIdOf(notice, transfer);
  const found = known === null && id !== null ? await readContract(id) : first;
  const contract = found.data;
  const turns = id !== null && needsInstallments(notice, contract, transfer) ? await readInstallments(id) : NOT_ASKED;
  // 볼 수 없는 약속이면 여는 화면이 그렇게 알려 주므로 다른 읽기가 실패했어도 읽음이 된다
  const cannotSee = id !== null && contract === null && !found.failed;
  const missed = !cannotSee && (found.failed || sent.failed || turns.failed);
  return { target: noticeTarget(notice, { contract, transfer, installments: turns.data }), missed };
}

export type NoticeDialog = Extract<NoticeTarget, { kind: 'ended' | 'failed' | 'account' }>;

export function useOpenNotice() {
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

  const go = (href: NoticeHref | '/(auth)/reset-pin') => {
    locked.current = true;
    router.push(href);
  };

  const open = async (notice: Notice) => {
    if (locked.current) return;
    locked.current = true;
    setOpeningId(notice.notificationId);
    const [startedVisit, generation] = [visit.current, sessionGeneration()];
    const { target, missed } = await findTarget(client, notice);
    if (startedVisit !== visit.current || generation !== sessionGeneration()) return;
    setOpeningId(null);
    if (target.kind === 'open') go(target.href);
    else locked.current = false;
    if (target.kind === 'ended' || target.kind === 'failed' || target.kind === 'account') setDialog(target);
    else if (target.kind === 'pinFree') toast('지금은 PIN이 잠겨 있지 않아요');
    else if (target.kind === 'disconnected') toast('이어지지 않은 연결이에요', { sub: '새 약속은 홈에서 시작할 수 있어요' });
    else if (target.kind === 'stay' && missed) toast('알림을 열지 못했어요', { sub: '잠시 뒤 다시 눌러 주세요' });
    else if (target.kind === 'stay' && transferIdOf(notice) !== null) toast('이 알림은 열 수 없어요');
    if (!missed) sendRead(notice);
  };

  /** 끝난 약속 보기, 약속 보기, 나중에 갚기, PIN 다시 정하기, 비밀번호 바꾸기 */
  const openFromDialog = () => {
    if (!dialog || locked.current) return;
    setDialog(null);
    if (dialog.kind === 'ended') go(endedHref(dialog.contractId));
    else if (dialog.kind === 'failed') go(contractPageHref(dialog.contractId));
    else if (dialog.account === 'pin') go('/(auth)/reset-pin');
    else {
      locked.current = true;
      // 내 정보 탭의 화면이라 아래에 내 정보를 깔아 준다(features/me/meAnchor.test.ts). 뒤로는 내 정보다
      router.push('/(tabs)/me/password', { withAnchor: true });
    }
  };
  /** 다시 갚기: 갚기 화면만 연다. 새 번호와 새 PIN 으로 보내는 것은 그 화면이 맡는다 */
  const repayFromDialog = () => {
    if (dialog?.kind !== 'failed' || locked.current) return;
    setDialog(null);
    go(repayPageHref(dialog.contractId));
  };

  return { open, openingId, dialog, openFromDialog, repayFromDialog, closeDialog: () => setDialog(null) };
}
