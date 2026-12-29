// 차용증 보기 F4n, 주인 진성민. 약속 상세(F5a, F5c)의 차용증 「보기 ›」가 여기로 온다. 갚는 중 새 차용증 7n(4.6.12)도 이 주소를 쓴다.
// 주소 값 pdf(판 번호)가 있으면 그 판의 PDF 뷰어(s4), 없거나 잘못되면 차용증 보기.
// 개발 모드 목업에서만 devState 로 갚는 중 변경 이야기(1091, 1092)의 7d 상황을 골라 7n 을 바로 연다. 실제 빌드는 무시한다.

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { paperVersion } from '@/domain/signedPaper';
import { useReceivedDevState } from '@/features/change/shared/hooks/useReceivedDevState';
import { F4nDocument } from '@/features/sign/shared/F4nDocument/F4nDocument';
import { F4nPdfViewer } from '@/features/sign/shared/F4nDocument/F4nPdfViewer';

export default function SignDocumentScreen() {
  const { id, pdf, devState } = useLocalSearchParams<{ id?: string; pdf?: string; devState?: string }>();
  const contractId = parseContractId(id);
  const version = paperVersion(pdf);
  const mock = useReceivedDevState(contractId, devState);
  if (mock === null) return null;
  if (contractId !== undefined && version !== null) return <F4nPdfViewer key={`${contractId}-${version}-${mock}`} contractId={contractId} version={version} />;
  return <F4nDocument key={`${contractId ?? 'none'}-${mock}`} contractId={contractId} />;
}
