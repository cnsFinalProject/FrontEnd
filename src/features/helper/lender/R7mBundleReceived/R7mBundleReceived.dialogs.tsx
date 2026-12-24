// 7m 알림창 a1~a8(12.16 1971:1050 ~), 그리고 피그마에 없는 결과 모름, 약속을 못 읽음, 인증 실패, 서명 저장 실패. 주인 탁유진(18번)
// 한 번에 하나만 뜨므로 Sheet 하나에 글과 버튼만 바꿔 넣는다. iOS 는 창 하나가 닫히는 동안 다른 창을 열지 못해,
// 다른 화면의 부품(IdentityFailed, SignSaveFailed, UnreadNotice)을 나란히 두지 않고 같은 글을 여기서 그린다.
// a1~a8 의 글은 domain/bundleReceived 가 정한다. 닫히는 동안에는 앞 글을 그대로 보인다.

import { useState } from 'react';
import { Text, View } from 'react-native';

import {
  acceptCopy,
  balanceChangedCopy,
  endedCopy,
  expiredCopy,
  rejectBody,
  rejectCopy,
  repayingCopy,
  signedCopy,
  undoCopy,
  unsureCopy,
  type DialogCopy,
  type ReceivedDialog,
} from '@/domain/bundleReceived';
import { Sheet, type SheetAction } from '@/ui/Sheet';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';

import type { ReceivedData } from './hooks/useReceivedData';
import { styles } from './R7mBundleReceived.dialogs.styles';
import type { RejectDraft } from './S2RejectSheet';

/** unread 약속을 다시 못 읽음, identity 와 retry 는 서명 */
export type ShownDialog = ReceivedDialog | 'unread' | 'identity' | 'retry';

/** 버튼이 하는 일 */
export type DialogActs = {
  close: () => void;
  accept: () => void;
  reject: () => void;
  undo: () => void;
  home: () => void;
  /** 약속 상세로 */
  leave: () => void;
  /** a7 확인: 요청이 끝났으면 약속 상세로, 아니면 닫기 */
  afterBalance: () => void;
  reread: () => void;
  /** 서명 알림창 닫기, 같은 인증으로 다시 서명 */
  closeSign: () => void;
  retrySign: () => void;
};

type Spec = DialogCopy & {
  /** 머리 글. 없으면 그리지 않는다 */
  tag?: '확인' | '예외';
  primary: SheetAction & { busy?: boolean };
  secondary?: SheetAction;
  onClose: () => void;
};

type Context = { data: ReceivedData; draft: RejectDraft; signing: boolean; acts: DialogActs };

const plain = (title: string, ...lines: string[]): DialogCopy => ({ title, lines: lines.map((text) => ({ text })) });

function specOf(dialog: ShownDialog, { data, draft, signing, acts }: Context): Spec {
  const { call, change, sending } = data;
  const { close, leave } = acts;
  const ok: SheetAction = { label: '확인', onPress: close };
  switch (dialog) {
    case 'accept':
      return {
        ...acceptCopy(change, call),
        tag: '확인',
        primary: { label: '수락하고 서명하기', onPress: acts.accept, busy: sending },
        secondary: { label: '돌아가기', onPress: close },
        onClose: close,
      };
    case 'signed':
      return { ...signedCopy(call), primary: { label: '홈으로', onPress: acts.home }, onClose: close };
    case 'reject':
      return {
        ...rejectCopy(call, rejectBody(draft.reason, draft.message)),
        tag: '확인',
        primary: { label: '거절 보내기', onPress: acts.reject, busy: sending },
        secondary: { label: '돌아가기', onPress: close },
        onClose: close,
      };
    case 'undo':
      return {
        ...undoCopy(change.expiresAt, data.now),
        tag: '확인',
        primary: { label: '수락 취소하기', onPress: acts.undo, busy: sending },
        secondary: { label: '계속 기다리기', onPress: close },
        onClose: close,
      };
    case 'expired':
      return { ...expiredCopy(change.expiresAt), primary: { label: '약속 보기', onPress: leave }, onClose: leave };
    case 'ended':
      return { ...endedCopy(call), tag: '예외', primary: { label: '약속 보기', onPress: leave }, onClose: leave };
    case 'repayingAccept':
      return { ...repayingCopy(call, 'accept'), tag: '예외', primary: ok, onClose: close };
    case 'repayingSign':
      return { ...repayingCopy(call, 'sign'), tag: '예외', primary: ok, onClose: close };
    case 'balanceAccept':
    case 'balanceSign': {
      const copy = balanceChangedCopy(dialog === 'balanceAccept' ? 'accept' : 'sign');
      return { ...copy, tag: '예외', primary: { label: '확인', onPress: acts.afterBalance }, onClose: acts.afterBalance };
    }
    case 'unsureAccept':
      return { ...unsureCopy('accept'), tag: '예외', primary: ok, onClose: close };
    case 'unsureReject':
      return { ...unsureCopy('reject'), tag: '예외', primary: ok, onClose: close };
    case 'unsureUndo':
      return { ...unsureCopy('undo'), tag: '예외', primary: ok, onClose: close };
    case 'unread':
      return {
        ...plain('불러오지 못했어요', '최신 내용을 불러오지 못했어요.', '잠시 후 다시 눌러 주세요.'),
        primary: { label: '다시 불러오기', onPress: acts.reread, busy: data.reading },
        secondary: { label: '홈으로', onPress: acts.home },
        onClose: acts.reread,
      };
    case 'identity':
      return {
        ...plain('본인 확인이 안 됐어요', '서명은 저장되지 않았어요.', '포트원 인증을 다시 해 주세요.'),
        primary: { label: '다시 인증하기', onPress: acts.closeSign },
        onClose: acts.closeSign,
      };
    case 'retry':
      return {
        ...plain('지금 서명을 마치지 못했어요', '서명이 아직 저장되지 않았어요.', '잠시 후 다시 눌러 주세요.'),
        primary: { label: '다시 시도', onPress: acts.retrySign, busy: signing },
        secondary: { label: '닫기', onPress: acts.closeSign },
        onClose: acts.closeSign,
      };
  }
}

export function ReceivedDialogs({ dialog, ...context }: Context & { dialog: ShownDialog | null }) {
  const [last, setLast] = useState<ShownDialog | null>(dialog);
  if (dialog !== null && dialog !== last) setLast(dialog);
  const drawn = dialog ?? last;
  if (drawn === null) return null;
  const { title, lines, tag, primary, secondary, onClose } = specOf(drawn, context);
  return (
    <Sheet
      visible={dialog !== null}
      tag={tag ?? null}
      title={title}
      body={
        <View style={styles.body}>
          {lines.map(({ text, strong }) => (
            <Text key={text} style={[styles.line, strong && styles.strong, keepAll]} {...hangulWord}>
              {keepUnits(text)}
            </Text>
          ))}
        </View>
      }
      primary={primary}
      secondary={secondary}
      onClose={onClose}
    />
  );
}
