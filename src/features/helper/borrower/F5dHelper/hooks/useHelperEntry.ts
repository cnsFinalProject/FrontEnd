// F5d 로 들어온 값(약속 번호, 연체 화면이나 알림함에서 왔는지, 개발 모드 상황)을 한 번만 쓰는 훅, 주인 탁유진(15번)
// 도우미는 하단 탭이라 한 번 열리면 계속 살아 있다. 주소 값을 받으면 화면 기억으로 옮기고 주소에서는 지운다.
// 그래서 나중에 탭을 직접 누르면(tabPress) 앞에 온 약속의 체크가 남지 않고, 같은 약속에서 다시 들어와도 새로 들어온 것으로 본다.
// 개발 모드 목업에서는 들어온 약속과 ?devState= 를 목업에 알린다(실제 빌드와 실제 서버에서는 아무 일도 하지 않는다).

import { useQueryClient } from '@tanstack/react-query';
import { router, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { assistantKeys, setHelperDevState, setHelperMockEntry } from '@/api/assistant';
import { contractKeys } from '@/api/contract';

/** 들어온 화면(주소 값 from): overdue 연체 화면, inbox 알림함. 약속 상세에서는 약속 번호만 온다 */
export type HelperFrom = 'overdue' | 'inbox';

export type HelperParams = {
  contractId?: number;
  from?: HelperFrom;
  devState?: string;
};

export type HelperEntry = {
  /** 주소로 고른 약속. 탭으로 바로 열었으면 null */
  contractId: number | null;
  /** 「닫기」가 돌아갈 화면. null 이면 약속 번호가 있으면 약속 상세, 없으면 홈 */
  from: HelperFrom | null;
  /** 요청안 만들기를 시작했으면 true(그 뒤에는 모자란 약속이 없을 때 b2 를 보일 수 있다) */
  used: boolean;
  /** 새로 들어올 때마다 1씩 커진다. 화면이 체크와 펼친 칸을 새로 시작하는 데 쓴다 */
  key: number;
};

const NO_ENTRY = { contractId: null, from: null, used: false };

const has = ({ contractId, from, devState }: HelperParams) => contractId !== undefined || from !== undefined || devState !== undefined;

/** 연체 화면은 약속 번호가 있어야 돌아갈 수 있다. 알림함은 번호 없이도 돌아간다(명세 EVT-01 의 도우미 알림에는 약속 번호가 없다) */
const toEntry = ({ contractId, from }: HelperParams) => ({
  contractId: contractId ?? null,
  from: from === 'overdue' && contractId === undefined ? null : (from ?? null),
  used: false,
});

function prepareMock({ contractId, devState }: HelperParams): void {
  setHelperDevState(devState);
  setHelperMockEntry(contractId);
}

export function useHelperEntry({ contractId, from, devState }: HelperParams) {
  const client = useQueryClient();
  const navigation = useNavigation();
  // 처음 값은 첫 읽기 전에 목업에 알린다(처음 그릴 때 한 번)
  const [entry, setEntry] = useState<HelperEntry>(() => {
    prepareMock({ contractId, from, devState });
    return { ...toEntry({ contractId, from, devState }), key: 0 };
  });
  // 살아 있는 탭에 새 주소 값이 오면 이전 값과 비교해 옮긴다(효과 대신, React 「이전 값으로 상태 고치기」)
  const [last, setLast] = useState<HelperParams>({ contractId, from, devState });
  if (last.contractId !== contractId || last.from !== from || last.devState !== devState) {
    setLast({ contractId, from, devState });
    if (has({ contractId, from, devState })) setEntry({ ...toEntry({ contractId, from, devState }), key: entry.key + 1 });
  }

  const opened = useRef(false);
  useEffect(() => {
    const first = !opened.current;
    opened.current = true;
    if (!has({ contractId, from, devState })) return;
    if (!first) {
      // 다른 화면에서 다시 들어옴: 목업에 알린 뒤 새로 읽는다. 실제 서버에서도 그사이 바뀐 것을 새로 본다
      prepareMock({ contractId, from, devState });
      void client.invalidateQueries({ queryKey: assistantKeys.all });
      void client.invalidateQueries({ queryKey: contractKeys.all });
    }
    router.setParams({ contractId: undefined, from: undefined, devState: undefined });
  }, [client, contractId, from, devState]);

  // 탭을 직접 누르면 들어온 약속과 화면, 체크를 비운다
  useEffect(() => {
    const listen = navigation.addListener as unknown as (type: 'tabPress', listener: () => void) => () => void;
    return listen('tabPress', () => setEntry((now) => ({ ...NO_ENTRY, key: now.key + 1 })));
  }, [navigation]);

  const consume = useCallback(() => setEntry((now) => (now.used ? now : { ...now, used: true })), []);
  return { entry, consume };
}
