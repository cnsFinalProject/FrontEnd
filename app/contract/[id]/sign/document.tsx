// 차용증 보기 F4n, 주인 진성민. 약속 상세(F5a, F5c)의 차용증 「보기 ›」가 여기로 온다. 갚는 중 새 차용증 7n(4.6.12)도 이 주소를 쓴다.
// 주소 값 pdf(판 번호)가 있으면 그 판의 PDF 뷰어(s4), 없거나 잘못되면 차용증 보기.

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { paperVersion } from '@/domain/signedPaper';
import { F4nDocument } from '@/features/sign/shared/F4nDocument/F4nDocument';
import { F4nPdfViewer } from '@/features/sign/shared/F4nDocument/F4nPdfViewer';

export default function SignDocumentScreen() {
  const { id, pdf } = useLocalSearchParams<{ id?: string; pdf?: string }>();
  const contractId = parseContractId(id);
  const version = paperVersion(pdf);
  if (contractId !== undefined && version !== null) return <F4nPdfViewer key={`${contractId}-${version}`} contractId={contractId} version={version} />;
  return <F4nDocument key={contractId ?? 'none'} contractId={contractId} />;
}
