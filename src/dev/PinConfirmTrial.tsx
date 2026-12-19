// F1i PIN 확인 시험 화면(개발용), 주인 탁유진
// 송금(F4f)과 갚기(F6) 화면이 아직 없어서, F1i 부품을 혼자 띄워 본다. 주소 app/dev/pin-confirm.tsx, 개발 모드(__DEV__)에서만.
// 숫자는 목업 숫자 정본(박도윤 → 이하린 2회차 10만 원). PIN 이 맞으면 「보내는 중」을 잠깐 보이고 토스트 뒤 돌아간다.
// 받은 승인 토큰은 화면에 보이지 않고 버린다(실제 갚기 요청은 F6 작업 때 잇는다).

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { F1iConfirmPin } from '@/features/auth/F1iConfirmPin/F1iConfirmPin';
import { toast } from '@/ui/toast';

/** 「보내는 중」을 보여 줄 시간 */
const SENDING_MS = 1500;

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/home');
}

export function PinConfirmTrial() {
  const [sending, setSending] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <F1iConfirmPin
      target={{ purpose: 'REPAY', installmentId: 2 }}
      amount={100_000}
      peerName="이하린"
      sending={sending}
      onBack={leave}
      onApproved={() => {
        setSending(true);
        timer.current = setTimeout(() => {
          setSending(false);
          toast('PIN이 맞았어요', { sub: '개발용 시험이라 실제로 보내지 않았어요' });
          leave();
        }, SENDING_MS);
      }}
    />
  );
}
