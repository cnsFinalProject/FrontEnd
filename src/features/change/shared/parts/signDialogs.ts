// 새 차용증 서명(7a s4, 7b s3)이 막혔을 때의 알림창 둘. 글은 묶음 조정(7m)과 처음 차용증(F4c)과 같다. 주인 진성민(4.6.1)

import type { ChangeSignDialog, useChangeSign } from '@/features/helper/lender/R7mBundleReceived/hooks/useChangeSign';

import type { DialogSpec } from './ChangeParts';

type Sign = Pick<ReturnType<typeof useChangeSign>, 'closeDialog' | 'retry' | 'busy'>;

/** identity 본인 확인이 안 됨, retry 서명이 저장되지 않음(같은 인증으로 다시) */
export function signSpec(dialog: NonNullable<ChangeSignDialog>, { closeDialog, retry, busy }: Sign): DialogSpec {
  if (dialog === 'identity') {
    return {
      title: '본인 확인이 안 됐어요',
      lines: [{ text: '서명은 저장되지 않았어요.' }, { text: '포트원 인증을 다시 해 주세요.' }],
      primary: { label: '다시 인증하기', onPress: closeDialog },
      onClose: closeDialog,
    };
  }
  return {
    title: '지금 서명을 마치지 못했어요',
    lines: [{ text: '서명이 아직 저장되지 않았어요.' }, { text: '잠시 후 다시 눌러 주세요.' }],
    primary: { label: '다시 시도', onPress: retry, busy },
    secondary: { label: '닫기', onPress: closeDialog },
    onClose: closeDialog,
  };
}
