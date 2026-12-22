// 손서명칸과 필수 확인 2개를 한 타일에(피그마 F4c s2 1860:2153, s2 켜짐 1860:2237. F4h s3, s7 도 같은 판), 주인 진성민
// 확인 글은 피그마 그대로: 「원문 제1~5조를 다 읽고 이해했어요」, 「전자서명으로 도장을 대신하는 데 동의해요」(F-CTR-18 필수 확인).
// 선과 체크는 화면이 들고 있다(본인 확인 s5 로 갔다 와도 남게).

import { forwardRef } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/ui/Card';
import { CheckMark } from '@/ui/Marks';
import { SignaturePad, type SignaturePadHandle } from '@/ui/sign/SignaturePad';
import type { SignStroke } from '@/ui/sign/signatureStrokes';
import { keepAll } from '@/ui/textWrap';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { styles } from './SignPlate.styles';

export const CONSENT_READ_ALL = '원문 제1~5조를 다 읽고 이해했어요';
export const CONSENT_E_SIGN = '전자서명으로 도장을 대신하는 데 동의해요';

type Props = {
  /** 서명칸 위 이름 줄. 예: 「채권자 박도윤」 */
  signerLabel: string;
  strokes: SignStroke[];
  onStrokes: (strokes: SignStroke[]) => void;
  onDrawingChange: (drawing: boolean) => void;
  readAll: boolean;
  eSignAgree: boolean;
  onReadAll: (next: boolean) => void;
  onESignAgree: (next: boolean) => void;
  /** 보내는 중이나 잠김 */
  disabled: boolean;
};

export const SignPlate = forwardRef<SignaturePadHandle, Props>(function SignPlate(
  { signerLabel, strokes, onStrokes, onDrawingChange, readAll, eSignAgree, onReadAll, onESignAgree, disabled },
  padRef,
) {
  return (
    <StepCard>
      <Card divided>
        <SignaturePad ref={padRef} label={signerLabel} strokes={strokes} onChange={onStrokes} onDrawingChange={onDrawingChange} disabled={disabled} />
        <ConsentRow label={CONSENT_READ_ALL} checked={readAll} onToggle={() => onReadAll(!readAll)} disabled={disabled} />
        <ConsentRow label={CONSENT_E_SIGN} checked={eSignAgree} onToggle={() => onESignAgree(!eSignAgree)} disabled={disabled} />
      </Card>
    </StepCard>
  );
});

function ConsentRow({ label, checked, onToggle, disabled }: { label: string; checked: boolean; onToggle: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onToggle}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={`필수, ${label}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.circle, checked ? styles.circleOn : styles.circleOff]}>{checked ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}</View>
      <Text style={[styles.label, keepAll]}>{label}</Text>
    </Pressable>
  );
}
