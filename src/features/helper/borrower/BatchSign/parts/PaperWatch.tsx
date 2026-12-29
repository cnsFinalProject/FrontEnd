// 끝까지 읽은 장의 서버 지문을 지켜본다. 다른 장을 읽거나 본인 확인을 하는 사이 원문이 바뀌면 알린다(7m 은 한 장이라 SignNewPaper 가 직접 본다). 주인 탁유진(27번)

import { useEffect, useRef } from 'react';

import { useChangePaper } from '../../../shared/hooks/useChangePaper';

type Props = { contractId: number; version: number; docHash: string; onChanged: (contractId: number) => void };

export function PaperWatch({ contractId, version, docHash, onChanged }: Props) {
  const { serverHash } = useChangePaper(contractId, version);
  const tell = useRef(onChanged);
  useEffect(() => {
    tell.current = onChanged;
  });
  useEffect(() => {
    if (serverHash && serverHash !== docHash) tell.current(contractId);
  }, [contractId, docHash, serverHash]);
  return null;
}
