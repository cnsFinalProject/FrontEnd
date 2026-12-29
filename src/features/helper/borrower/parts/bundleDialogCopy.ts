// 7j a1~a5, a7 과 7k a1~a4, a6 알림창 글(12.16, 피그마 그대로. a2 는 상대가 보낸 요청일 때만 새 글)과 버튼. 그리는 것은 F5dHelper.dialogs 의 Sheet 하나. 주인 탁유진(17번)
// 어떤 오류가 어느 알림창인지는 domain/helperBundle bundleSendDialog, 취소를 물을 때 어느 것인지는 cancelDialog, 버튼이 하는 일은 F5dHelper 가 정한다.
// 본문에서 ** 로 감싼 곳은 남색 굵은 글이다. 수달 없이 머리 글 「예외」(warn), 「확인」(confirm).

import { contractsWord, peopleWord } from '@/domain/helper';
import { cancelLead, type BundleDialog } from '@/domain/helperBundle';
import { formatDeadline, parseDeadline } from '@/domain/remaining';
import type { ChangeBatch } from '@/types';

import type { DialogActs, DialogCopy } from '../F5dHelper/F5dHelper.dialogs';

export type BundleDialogContext = {
  /** 걸린 약속의 상대 부름말 「도윤님」. 어느 약속인지 모르면 null */
  call: string | null;
  /** 지금 7j 에서 보내려는 분들의 부름말. 한 분이면 그 이름으로 말한다 */
  targets: readonly string[];
  /** 7k 가 보고 있는 묶음 */
  batch: Pick<ChangeBatch, 'items' | 'signDueAt'> | null;
  /** 걸린 약속의 열린 요청을 상대가 보냄. 누가 보냈는지 모르면 false */
  received: boolean;
};

/** 7k a3, 묶음 서명도 쓴다. call 은 걸린 약속의 부름말(모르면 null) */
export function repayingCopy(call: string | null, signDueAt: string | null | undefined): { title: string; body: string } {
  const until = signDueAt && parseDeadline(signDueAt) !== null ? `\n${formatDeadline(signDueAt)}까지 서명해 주세요.` : '';
  return { title: '결과를 기다리는 갚기가 있어요', body: `${call ? `${call} 약속에 ` : ''}결과를 기다리는 갚기가 있어요.\n결과가 나오면 서명할 수 있어요.${until}` };
}

/** 7k a4, 묶음 서명도 쓴다 */
export const balanceCopy = (count: number): { title: string; body: string } => ({
  title: '그사이 남은 돈이 바뀌었어요',
  body: `이 요청으로는 서명할 수 없어요.\n${contractsWord(count)} 모두 지금 일정 그대로예요.`,
});

export function bundleDialogCopy(dialog: BundleDialog, { call, targets, batch, received }: BundleDialogContext, acts: DialogActs): DialogCopy {
  const ok = { label: '확인', onPress: acts.close };
  const close = { label: '닫기', onPress: acts.close };
  const notSent = `**${targets.length === 1 ? `${targets[0]}께` : `${peopleWord(targets.length)} 모두에게`} 아직 안 갔어요.**`;
  const count = batch?.items.length ?? targets.length;
  const same = `${contractsWord(count)} 모두 지금 일정 그대로예요.`;
  const used = '약속마다 요청 1번을 쓴 것으로 세요.';
  switch (dialog) {
    case '7j-a1':
      return { tone: 'warn', title: '결과를 기다리는 갚기가 있어요', body: `보낸 갚기 결과가 나오면 보낼 수 있어요.\n${notSent}`, primary: ok };
    case '7j-a2':
      return {
        tone: 'warn',
        title: '답을 기다리는 요청이 있어요',
        body: `${received && call ? `**${call}**이 ` : call ? `**${call} 약속**에 ` : ''}보낸 요청이 아직 열려 있어요.\n그 요청이 끝나야 함께 보낼 수 있어요.`,
        primary: { label: received ? '받은 요청 보기' : '보낸 요청 보기', onPress: acts.showRequest },
        secondary: close,
      };
    case '7j-a3':
      return { tone: 'warn', title: '일정이 맞지 않아요', body: '고친 일정의 합계나 날짜 순서가 맞지 않아요.\n한 회차는 1,000만원까지예요.', primary: { label: '다시 고치기', onPress: acts.fix }, secondary: close };
    case '7j-a4':
      return { tone: 'warn', title: '더 보낼 수 없어요', body: `${call ? `**${call} 약속**은 ` : ''}이번 변경에서\n요청을 3번 다 보냈어요.`, primary: ok };
    case '7j-a5':
      return { tone: 'warn', title: '보내지 못했어요', body: `인터넷을 확인하고 다시 보내 주세요.\n${notSent}`, primary: { label: '다시 보내기', onPress: acts.retry }, secondary: close };
    case '7j-a7':
      return {
        tone: 'confirm',
        title: '요청안을 버릴까요?',
        body: '**지금 일정 그대로예요.**\n다시 바꾸려면 도우미에게 처음부터 부탁해요.',
        primary: { label: '버리기', onPress: acts.discard },
        secondary: { label: '돌아가기', onPress: acts.close },
      };
    case '7k-a1':
    case '7k-a2':
    case '7k-a6': {
      const lead = batch && cancelLead(batch.items);
      return {
        tone: 'confirm',
        title: '요청을 취소할까요?',
        body: (lead ? [`**${lead}**`, same, used] : [same, `${peopleWord(count)}께 취소 알림이 가요.`, used]).join('\n'),
        primary: { label: '요청 취소하기', onPress: acts.cancel },
        secondary: { label: dialog === '7k-a6' ? '닫기' : '계속 기다리기', onPress: acts.close },
      };
    }
    case '7k-a3':
      return { tone: 'warn', ...repayingCopy(call, batch?.signDueAt), primary: ok };
    case '7k-a4':
      return { tone: 'warn', ...balanceCopy(count), primary: { label: '확인', onPress: acts.ended } };
  }
}
