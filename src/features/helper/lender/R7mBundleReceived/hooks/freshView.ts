// 답이나 서명이 실패한 뒤, 방금 다시 읽은 약속(API-CTR-02)으로 화면을 다시 고른다. 주인 탁유진(18번)

import type { QueryClient } from '@tanstack/react-query';

import { contractKeys } from '@/api/contract';
import { receivedView, type ReceivedView } from '@/domain/bundleReceived';
import { isSavedPaper, signedByMe } from '@/domain/changeSigned';
import type { Contract } from '@/types';

import { savedPaperOf } from '../../../shared/hooks/savedPaper';

/** 저장소의 약속으로 고른 화면. 약속이 없으면 null. 열린 요청에 없으면 끝난 것으로 본다(어떻게 끝났는지는 화면이 이력에서 읽는다) */
export function freshView(client: QueryClient, contractId: number, changeId: number, paperVersion: number | null): ReceivedView | null {
  const detail = client.getQueryData<Contract>(contractKeys.detail(contractId));
  if (!detail) return null;
  const { pendingChange } = detail;
  if (pendingChange?.changeId !== changeId) return 'ended';
  const signed = signedByMe(detail, paperVersion) || isSavedPaper(savedPaperOf(client, contractId), pendingChange, paperVersion);
  return receivedView(pendingChange, { signed, accepted: pendingChange.status === 'ACCEPTED' });
}
