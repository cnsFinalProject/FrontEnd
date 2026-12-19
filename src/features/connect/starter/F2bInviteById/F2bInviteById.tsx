// F2b 비대면 계약, 아이디로 초대, 피그마 1208 프론트 F2b 1258:2494(긴 화면 1258:25392), 보내는 사람(두 역할), 주인 진성민
// 주소 값으로 고른다(hooks/inviteForm.ts inviteEntry): 역할만 있으면 s1(FindFlow), 계약 번호가 있으면 s2, s3(WaitFlow).
// 역할을 모르면 방식 고르기, 번호가 잘못됐으면 「약속을 찾을 수 없어요」.

import { Redirect, useRouter } from 'expo-router';

import { FindFlow } from './FindFlow';
import type { InviteEntry } from './hooks/inviteForm';
import { InviteMissing, WaitFlow } from './WaitFlow';

export function F2bInviteById({ entry }: { entry: InviteEntry }) {
  const router = useRouter();
  switch (entry.kind) {
    case 'find':
      return <FindFlow role={entry.role} again={entry.again} />;
    case 'wait':
      return <WaitFlow contractId={entry.contractId} />;
    case 'missing':
      return <InviteMissing onHome={() => router.dismissTo('/(tabs)/home')} />;
    case 'choose':
      return <Redirect href="/connect" />;
  }
}
