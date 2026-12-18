// F2b 아이디로 초대 보내기, 주인 진성민. 화면은 src/features/connect/starter/F2bInviteById/F2bInviteById.tsx
// /connect/invite?role=LENDER|BORROWER = s1, &again=5001 이면 그 초대의 아이디를 채운 s1(다시 초대하기), ?contractId=5001 = s2, s3.
// 아이디와 이름은 주소에 넣지 않는다. 같은 화면에서 주소 값만 바뀌어도 새로 시작하게 key 를 둔다.

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F2bInviteById } from '@/features/connect/starter/F2bInviteById/F2bInviteById';
import { inviteEntry } from '@/features/connect/starter/F2bInviteById/hooks/inviteForm';

export default function ConnectInviteScreen() {
  const { contractId, role, again } = useLocalSearchParams<{ contractId?: string; role?: string; again?: string }>();
  const entry = inviteEntry({
    hasContractId: contractId !== undefined,
    contractId: parseContractId(contractId),
    role,
    again: parseContractId(again),
  });
  return <F2bInviteById key={`${contractId ?? ''}/${role ?? ''}/${again ?? ''}`} entry={entry} />;
}
