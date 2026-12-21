// 역할 주소의 화면 고르기: 약속(API-CTR-02)을 읽어 contract.me 로 빌려준 사람 화면과 빌린 사람 화면 중 하나를 그린다. docs/structure.md 3-1절
// 만든 사람 탁유진(4.5.1 약속 상세), 주인 진성민(src/ui).
// 불러오는 중이거나 실패면 fallback 을 그린다. 화면마다 피그마의 빈 틀과 알림창(a1 불러오지 못함, a2 볼 수 없음)이 달라서
// LoadingScreen, ErrorScreen 을 따로 두지 않고 주소가 고른다(약속 상세는 features/contract/shared/DetailFallback).
// 주소의 약속 번호가 잘못돼 읽기를 시작하지 않으면(query 꺼짐) 없는 약속(CONTRACT_NOT_FOUND)으로 본다.
// 다시 읽기가 볼 수 없음(403, 404, domain/cannotSee)으로 끝나면 예전 data 가 남아 있어도 화면을 그리지 않고 fallback(a2)을 먼저 그린다.
// 다음 읽기가 되면(예외 스위치를 끈 뒤 등) 다시 화면을 그린다.

import type { UseQueryResult } from '@tanstack/react-query';
import type { ComponentType } from 'react';

import { apiError } from '@/api/client';
import { cannotSeeError } from '@/domain/cannotSee';
import type { Contract } from '@/types';

export type RoleScreenProps = { contract: Contract };

export type RoleFallbackProps = {
  /** null 이면 불러오는 중 */
  error: unknown;
  onRetry: () => void;
  /** 다시 불러오는 중 */
  retrying: boolean;
};

type Props = {
  query: UseQueryResult<Contract>;
  lender: ComponentType<RoleScreenProps>;
  borrower: ComponentType<RoleScreenProps>;
  fallback: ComponentType<RoleFallbackProps>;
};

const NOT_FOUND = apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);

export function RoleRoute({ query, lender: Lender, borrower: Borrower, fallback: Fallback }: Props) {
  const contract = query.data;
  const blocked = query.isError && cannotSeeError(query.error);
  if (contract && !blocked) return contract.me === 'lender' ? <Lender contract={contract} /> : <Borrower contract={contract} />;
  const disabled = query.isPending && query.fetchStatus === 'idle' && !query.isError;
  const error = disabled ? NOT_FOUND : query.isError ? query.error : null;
  return <Fallback error={error} onRetry={() => void query.refetch()} retrying={query.isFetching} />;
}
