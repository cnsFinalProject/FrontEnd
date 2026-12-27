// F5d b1 도우미가 꺼져 있을 때(12.22 2444:1670). 동의 칸은 F5c HelperConsent, 켤지 묻는 알림창은 F5c a3 을 다시 쓴다. 주인 탁유진
// 「자세히 ›」는 갈 곳이 정해지지 않아 그리지 않는다(F5c 와 같음). 켜지면 마지막 실행을 다시 읽어 저절로 s1 이 된다.

import { useState } from 'react';

import { ASSISTANT_CONSENT_VERSION, useUpdateAssistantSettings } from '@/api/assistant';
import { useMe } from '@/api/user';
import { helloLead } from '@/domain/helper';
import { A3TurnOnHelper } from '@/features/contract/borrower/F5cBorrowerDetail.dialogs';
import { HelperConsent, type HelperConsentCopy } from '@/features/contract/borrower/parts/HelperConsent';
import { useAliveRef } from '@/lib/useAliveRef';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { Button } from '@/ui/Button';
import { toast } from '@/ui/toast';

import { HelperFrame } from './parts/HelperFrame';
import { Footer, LinkButton } from './parts/HelperTiles';

const COPY: HelperConsentCopy = {
  makeTitle: '모자라면 변경 요청안 만들기',
  send: '도우미는 상대에게 아무것도 보내지 않아요.\n상대가 수락해야 바뀌어요',
  hidden: '상대에게는 켰는지 보이지 않아요',
  consentNote: '거래내역은 날짜와 금액만 읽어요',
};

const failed = () => toast('도우미를 켜지 못했어요', { sub: '잠시 뒤 다시 켜 주세요' });

type Props = { lenderNames: readonly string[]; tabSpace: number; onLater: () => void };

export function B1Consent({ lenderNames, tabSpace, onLater }: Props) {
  const me = useMe();
  const update = useUpdateAssistantSettings();
  const once = useSingleFlight();
  const alive = useAliveRef();
  const [agreed, setAgreed] = useState(false);
  const [asking, setAsking] = useState(false);

  const turnOn = () =>
    once((done) => {
      // 실서버에서는 동의 버전이 정해지기 전까지 켜기를 보내지 않는다(F5c 와 같음, src/api/assistant.ts)
      if (ASSISTANT_CONSENT_VERSION === null) {
        failed();
        done();
        return;
      }
      update.mutate(
        { enabled: true, consentVersion: ASSISTANT_CONSENT_VERSION },
        {
          onSuccess: () => alive.current && setAsking(false),
          onError: failed,
          onSettled: () => done(),
        },
      );
    });

  return (
    <>
      <HelperFrame
        bubble={{ lead: helloLead(me.data?.name, lenderNames), title: '도우미를\n켜 볼까요?' }}
        pose="calendarMoney"
        tabSpace={tabSpace}
        footer={
          <Footer>
            <Button label="도우미 켜기" onPress={() => setAsking(true)} disabled={!agreed} />
            <LinkButton label="다음에 할게요" onPress={onLater} />
          </Footer>
        }
      >
        <HelperConsent agreed={agreed} onToggle={() => setAgreed((now) => !now)} copy={COPY} numbered={false} />
      </HelperFrame>
      <A3TurnOnHelper visible={asking} busy={update.isPending} onTurnOn={turnOn} onClose={() => setAsking(false)} />
    </>
  );
}
