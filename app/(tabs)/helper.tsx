// 상환 일정 도우미 주소(하단 탭), F5d, 주인 탁유진
// 약속 상세는 ?contractId=, 연체 화면은 ?contractId=&from=overdue, 알림함은 ?contractId=&from=inbox 로 연다(그 밖의 from 은 버림). 개발 모드 목업에서만 ?devState= 로 상황을 고른다(docs/frontend.md 「도우미 화면(F5d) 기준」).
// 주소 값은 화면이 한 번 쓰고 지운다(탭을 다시 눌렀을 때 앞에 고른 약속이 남지 않게).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F5dHelper } from '@/features/helper/borrower/F5dHelper/F5dHelper';
import { useTabBarSpace } from '@/ui/TabBar';

export default function HelperRoute() {
  const { contractId, from, devState } = useLocalSearchParams<{ contractId?: string; from?: string; devState?: string }>();
  return <F5dHelper tabSpace={useTabBarSpace()} contractId={parseContractId(contractId)} from={from === 'overdue' || from === 'inbox' ? from : undefined} devState={__DEV__ ? devState : undefined} />;
}
