// 7m s2 거절 이유 시트(12.16 1971:555): 이유 칩 넷(하나, 다시 누르면 풀림, 안 골라도 됨)과 덧붙이는 말 100자. 주인 탁유진(18번)
// 고른 이유와 쓰던 말은 부른 화면이 갖고 있어, 돌아갔다가 다시 열어도 남는다. 화면 기억에만 두고 기록이나 주소에 남기지 않는다.
// 시트가 떠 있는 동안의 알림창(a3 등)은 children 으로 받아 이 창 위에 띄운다.

import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { ChangeRejectReason } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Choice, type ChoiceOption } from '@/ui/Choice';
import { Field } from '@/ui/Field';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { BottomSheet } from '../../borrower/parts/BottomSheet';
import { BundleNote } from '../../borrower/parts/BundleParts';
import { styles } from './S2RejectSheet.styles';

const REASONS: readonly ChoiceOption<ChangeRejectReason>[] = [
  { value: 'MORE_INSTALLMENTS', label: '회차가 늘어나요' },
  { value: 'DATE', label: '날짜' },
  { value: 'AMOUNT', label: '금액' },
  { value: 'OTHER', label: '기타' },
];

/** 덧붙이는 말 글자 수(API-CTR-32 message) */
const MESSAGE_MAX = 100;

/** 고른 이유와 쓰던 말 */
export type RejectDraft = { reason: ChangeRejectReason | null; message: string };

type Props = {
  visible: boolean;
  /** 「하린님」 */
  call: string;
  /** 버튼 위 안내. 없으면 7m 글(진성민 12.28 더함, 7e 와 7h 가 자기 글을 넘긴다) */
  note?: string;
  draft: RejectDraft;
  onChange: (draft: RejectDraft) => void;
  disabled: boolean;
  onSend: () => void;
  onClose: () => void;
  children: ReactNode;
};

export function S2RejectSheet({ visible, call, note, draft, onChange, disabled, onSend, onClose, children }: Props) {
  const { reason, message } = draft;
  return (
    <BottomSheet visible={visible} onClose={onClose} grab>
      <Text style={[styles.title, keepAll]} accessibilityRole="header" {...hangulWord}>
        어떤 점이 어려운가요?
      </Text>
      <View style={styles.plate}>
        <Card>
          <View style={styles.tile}>
            <Choice
              title="거절 이유"
              hint="고르지 않아도 돼요"
              options={REASONS}
              selected={reason ? [reason] : []}
              onChange={([next]) => onChange({ reason: next ?? null, message })}
            />
          </View>
        </Card>
        <Card>
          <View style={styles.tile}>
            <Field label="덧붙이는 말" value={message} onChangeText={(next) => onChange({ reason, message: next })} multiline large maxLength={MESSAGE_MAX} showCount />
          </View>
        </Card>
      </View>
      <BundleNote text={note ?? `${call}만 봐요\n거절하면 함께 바꾸던 약속이 모두 원래대로예요`} />
      <View style={styles.buttons}>
        <Button label="거절 보내기" onPress={onSend} disabled={disabled} />
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="돌아가기" style={({ pressed }) => [styles.back, pressed && styles.backPressed]}>
          <Text style={styles.backLabel}>돌아가기</Text>
        </Pressable>
      </View>
      {children}
    </BottomSheet>
  );
}
