// F4n 알림창, 피그마 a1 1258:46919, 주인 진성민. 불러오지 못함, 볼 수 없음은 DetailFallback(약속 상세, 영수증과 같음).
// 내려받기 실패, 아직 서명 전, 서명한 원문과 다름은 피그마에 없어 영수증(F6f a3, 「아직 영수증이 없어요」)과 같은 모양의 가안 글이다(src/api/MISSING.md).

import { Text } from 'react-native';

import type { LockText } from '@/domain/signedPaper';
import { Sheet } from '@/ui/Sheet';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './F4nDocument.styles';

/** a1 내려받기는 잠겨 있어요 */
export function A1Locked({ visible, text, onClose }: { visible: boolean; text: LockText; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="내려받기는 잠겨 있어요"
      body={
        <Text style={[styles.lockBody, keepAll]} {...hangulWord}>
          <Text style={styles.lockStrong}>{text.strong}</Text>
          {`\n${text.rest}`}
        </Text>
      }
      primary={{ label: '확인', onPress: onClose }}
      onClose={onClose}
    />
  );
}

export function SaveFailed(props: { visible: boolean; busy: boolean; onRetry: () => void; onClose: () => void }) {
  const { visible, busy, onRetry, onClose } = props;
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="차용증 PDF를 내려받지 못했어요"
      body={'차용증 내용은 그대로 볼 수 있어요.\n잠시 뒤 다시 내려받아 주세요.'}
      primary={{ label: '다시 내려받기', onPress: onRetry, busy }}
      secondary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/**
 * 보관한 PDF 가 서명한 원문과 다름(DOCUMENT_INTEGRITY_FAILED). 다시 읽어도 같아 「다시 불러오기」가 없다. 빈 틀 위에 뜨고 덮개를 눌러도 닫지 않는다.
 * 내용이 보이는 화면 위에 뜨면(끝난 약속 F9e) onClose 를 준다. 「확인」이나 덮개로 닫는다
 */
export function BrokenPaper({ visible, ...to }: { visible: boolean } & ({ onDetail: () => void } | { onClose: () => void })) {
  const closes = 'onClose' in to;
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="차용증을 열 수 없어요"
      body={'보관된 PDF가 서명한 원문과 달라요.\n잘못된 내용을 보이지 않으려고 열지 않았어요.'}
      primary={closes ? { label: '확인', onPress: to.onClose } : { label: '약속 보기', onPress: to.onDetail }}
      onClose={closes ? to.onClose : () => undefined}
    />
  );
}

/** 빈 틀 위에 뜨고 덮개를 눌러도 닫지 않는다 */
export function NotSignedYet({ visible, onDetail }: { visible: boolean; onDetail: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="아직 차용증이 없어요"
      body="두 사람이 모두 서명하면 볼 수 있어요."
      primary={{ label: '약속 보기', onPress: onDetail }}
      onClose={() => undefined}
    />
  );
}
