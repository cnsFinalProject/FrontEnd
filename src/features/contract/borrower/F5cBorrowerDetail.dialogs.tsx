// F5c 알림창: a3 도우미를 켤까요?(12.19 2243:1918), a4 도우미를 끌까요?(12.19 2243:2409), 주인 탁유진
// a1, a2(불러오지 못함, 볼 수 없음)는 DetailFallback.

import { Sheet } from '@/ui/Sheet';

/** a3 「켜기」 → 도우미 켜짐, F5d. 「다음에」 → s2 그대로 */
export function A3TurnOnHelper(props: { visible: boolean; busy: boolean; onTurnOn: () => void; onClose: () => void }) {
  const { visible, busy, onTurnOn, onClose } = props;
  return (
    <Sheet
      visible={visible}
      title="도우미를 켤까요?"
      body={'내 계좌 거래내역을 읽어요.\n끄면 동의도 철회돼요.'}
      primary={{ label: '켜기', onPress: onTurnOn, busy }}
      secondary={{ label: '다음에', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a4 「끄기」 → 도우미 꺼짐, 기억한 답 지움, s1. 「그대로 두기」 → s3 그대로. memory 는 기억한 답이 하나일 때만 넘긴다(둘 이상이면 이름 없이) */
export function A4TurnOffHelper(props: { visible: boolean; busy: boolean; memory: string | null; onTurnOff: () => void; onClose: () => void }) {
  const { visible, busy, memory, onTurnOff, onClose } = props;
  const lost = memory ? `기억한 답(${memory})이 지워지고,` : '기억한 답이 지워지고,';
  return (
    <Sheet
      visible={visible}
      title="도우미를 끌까요?"
      body={`${lost}\n다시 켜도 돌아오지 않아요.`}
      primary={{ label: '끄기', onPress: onTurnOff, busy }}
      secondary={{ label: '그대로 두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
