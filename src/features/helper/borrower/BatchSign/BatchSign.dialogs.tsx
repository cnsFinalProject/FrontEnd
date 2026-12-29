// 묶음 서명 알림창: 약속을 못 읽음, 인증 실패, 서명 저장 실패는 7m 과 같은 글, 갚기 확인 중은 7k a3, 남은 돈이 바뀜은 7k a4. 주인 탁유진(27번)
// 한 번에 하나만 뜨므로 Sheet 하나에 글과 버튼만 바꿔 넣는다. 닫히는 동안에는 앞 글을 그대로 보인다.

import { useState } from 'react';

import { Sheet, type SheetAction } from '@/ui/Sheet';

import { balanceCopy, repayingCopy } from '../parts/bundleDialogCopy';

export type BatchSignDialog = 'unread' | 'identity' | 'retry' | 'repaying' | 'balance';

type Props = {
  dialog: BatchSignDialog | null;
  /** 막힌 약속의 부름말 */
  call: string | null;
  count: number;
  signDueAt: string | null | undefined;
  /** 「서명이 아직 저장되지 않았어요.」, 일부가 저장됐으면 「한 장은 서명했고, 남은 한 장은 아직이에요.」 */
  unsaved: string;
  signing: boolean;
  reading: boolean;
  acts: { reread: () => void; home: () => void; closeSign: () => void; retrySign: () => void; closeBlocked: () => void; ended: () => void };
};

type Spec = { warn?: boolean; title: string; body: string; primary: SheetAction & { busy?: boolean }; secondary?: SheetAction; onClose: () => void };

function specOf(dialog: BatchSignDialog, { call, count, signDueAt, unsaved, signing, reading, acts }: Props): Spec {
  switch (dialog) {
    case 'unread':
      return {
        title: '불러오지 못했어요',
        body: '최신 내용을 불러오지 못했어요.\n잠시 후 다시 눌러 주세요.',
        primary: { label: '다시 불러오기', onPress: acts.reread, busy: reading },
        secondary: { label: '홈으로', onPress: acts.home },
        onClose: acts.reread,
      };
    case 'identity':
      return { title: '본인 확인이 안 됐어요', body: `${unsaved}\n포트원 인증을 다시 해 주세요.`, primary: { label: '다시 인증하기', onPress: acts.closeSign }, onClose: acts.closeSign };
    case 'retry':
      return {
        title: '지금 서명을 마치지 못했어요',
        body: `${unsaved}\n잠시 후 다시 눌러 주세요.`,
        primary: { label: '다시 시도', onPress: acts.retrySign, busy: signing },
        secondary: { label: '닫기', onPress: acts.closeSign },
        onClose: acts.closeSign,
      };
    case 'repaying':
      return { warn: true, ...repayingCopy(call, signDueAt), primary: { label: '확인', onPress: acts.closeBlocked }, onClose: acts.closeBlocked };
    case 'balance':
      return { warn: true, ...balanceCopy(count), primary: { label: '확인', onPress: acts.ended }, onClose: acts.ended };
  }
}

export function BatchSignDialogs(props: Props) {
  const { dialog } = props;
  const [last, setLast] = useState<BatchSignDialog | null>(dialog);
  if (dialog !== null && dialog !== last) setLast(dialog);
  const drawn = dialog ?? last;
  if (drawn === null) return null;
  const { warn, title, body, primary, secondary, onClose } = specOf(drawn, props);
  return <Sheet visible={dialog !== null} tag={warn ? '예외' : null} title={title} body={body} primary={primary} secondary={secondary} onClose={onClose} />;
}
