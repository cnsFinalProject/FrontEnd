// F2a s1 방식 고르기, 주인 진성민
// 홈(F1e, F1f) 「+ 가족한테 돈 빌리기」에서 들어온다. 화면은 src/features/connect/starter/F2aChoose.tsx

import { useLocalSearchParams } from 'expo-router';

import { F2aChoose } from '@/features/connect/starter/F2aChoose';

export default function ConnectScreen() {
  // noAccount=1: 주계좌가 없어 돌아왔으니 들어오자마자 a0
  const { noAccount } = useLocalSearchParams<{ noAccount?: string }>();
  return <F2aChoose openNoAccount={noAccount === '1'} />;
}
