// F1h s1 본인인증 판, 주인 탁유진
// 피그마 12.10 F1h 1649:543 s1: 통신사, 이름, 생년월일, 휴대폰 + 「인증번호 받기」(보내면 「보냈어요」) →
// 노랑 인증번호 카드(6칸, 남은 시간 막대와 「2:41」, 「문자가 안 왔나요?」 + 「인증번호 다시 받기」).
// 목업 모드에서는 판 위에 「테스트 인증, 실제 본인인증이 아니에요」를 보인다(AGENTS.md, 피그마 F1b s4 글).
// 가입 F1b s4 도 같은 판을 머리줄만 바꿔 쓴다(header).

import type { Ref } from 'react';
import { Pressable, Text, type TextInputInstance, View } from 'react-native';

import { USE_MOCK } from '@/api/client';
import { codeTimeRatio, formatBirthDate, formatPhone, type IdentityForm } from '@/domain/identityForm';
import { formatClock } from '@/domain/remaining';
import { Field } from '@/ui/Field';
import { CheckMark } from '@/ui/Marks';
import { StepCard, type StepCardHeader } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { CarrierSelect } from './CarrierSelect';
import { CodeCells } from './CodeCells';
import { PassChip } from './PassChip';
import { styles } from './IdentityPlate.styles';

type Props = {
  form: IdentityForm;
  onForm: (form: IdentityForm) => void;
  /** 「인증번호 받기」를 누를 수 있는지(입력이 맞을 때) */
  canSend: boolean;
  /** 번호를 보냈는지(보낸 뒤로는 본인 정보 칸을 잠근다) */
  sent: boolean;
  sending: boolean;
  onSend: () => void;
  code: string;
  onCode: (code: string) => void;
  codeRef?: Ref<TextInputInstance>;
  /** 남은 시간(밀리초). 보내기 전이면 null */
  leftMs: number | null;
  /** 번호 확인이 끝났는지. 끝났으면 6칸을 잠그고 3분 막대 대신 「본인인증 완료」 */
  verified?: boolean;
  /** 확인 중이면 모두 잠근다 */
  busy: boolean;
  /** 판 머리줄. 기본은 F1h 「1 / 2 본인인증」, 가입(F1b s4)은 「4 / 5 본인인증」 */
  header?: StepCardHeader;
};

const DEFAULT_HEADER: StepCardHeader = { index: 1, total: 2, title: '본인인증' };

export function IdentityPlate({ form, onForm, canSend, sent, sending, onSend, code, onCode, codeRef, leftMs, verified = false, busy, header = DEFAULT_HEADER }: Props) {
  const lockInfo = sent || sending || busy;
  return (
    <StepCard header={header}>
      {USE_MOCK ? <Text style={styles.testNote}>테스트 인증, 실제 본인인증이 아니에요</Text> : null}
      <View style={styles.fields}>
        <CarrierSelect value={form.carrier} onChange={(carrier) => onForm({ ...form, carrier })} disabled={lockInfo} />
        <Field
          label="이름"
          value={form.name}
          onChangeText={(name) => onForm({ ...form, name })}
          disabled={lockInfo}
          inputProps={{ autoComplete: 'name', textContentType: 'name', autoCorrect: false, returnKeyType: 'next' }}
        />
        <Field
          label="생년월일"
          value={form.birthDate}
          onChangeText={(text) => onForm({ ...form, birthDate: formatBirthDate(text) })}
          placeholder="1999.04.12"
          maxLength={10}
          disabled={lockInfo}
          inputProps={{ keyboardType: 'number-pad', inputMode: 'numeric', autoComplete: 'birthdate-full' }}
        />
        <View style={styles.phoneRow}>
          <View style={styles.phoneField}>
            <Field
              label="휴대폰"
              value={form.phone}
              onChangeText={(text) => onForm({ ...form, phone: formatPhone(text) })}
              placeholder="010-1234-5678"
              maxLength={13}
              disabled={lockInfo}
              inputProps={{ keyboardType: 'phone-pad', inputMode: 'tel', autoComplete: 'tel', textContentType: 'telephoneNumber' }}
            />
          </View>
          {sent ? (
            <View style={styles.sentChip} accessible accessibilityLabel="인증번호를 보냈어요">
              <CheckMark size={size.checkIcon} color={colors.ok} />
              <Text style={styles.sentText}>보냈어요</Text>
            </View>
          ) : (
            <Pressable
              style={[styles.sendButton, (!canSend || sending || busy) && styles.sendOff]}
              onPress={onSend}
              disabled={!canSend || sending || busy}
              accessibilityRole="button"
              accessibilityLabel="인증번호 받기"
              accessibilityState={{ disabled: !canSend || sending || busy, busy: sending }}
            >
              <Text style={[styles.sendText, (!canSend || sending || busy) && styles.sendTextOff]}>{sending ? '보내는 중' : '인증번호 받기'}</Text>
            </Pressable>
          )}
        </View>
      </View>
      {sent ? (
        <View style={styles.codeCard}>
          <Text style={styles.label}>인증번호 6자리</Text>
          <CodeCells value={code} onChange={onCode} disabled={busy || verified} inputRef={codeRef} />
          {verified ? (
            <View style={styles.timeRow}>
              <PassChip text="본인인증 완료" />
            </View>
          ) : (
            <View style={styles.timeRow}>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${codeTimeRatio(leftMs ?? 0) * 100}%` }]} />
              </View>
              <Text style={styles.clock} accessibilityLabel={`남은 시간 ${formatClock(leftMs ?? 0)}`}>
                {formatClock(leftMs ?? 0)}
              </Text>
            </View>
          )}
          <View style={styles.divider} />
          <View style={styles.resendRow}>
            <Text style={styles.resendAsk}>문자가 안 왔나요?</Text>
            <Pressable
              style={({ pressed }) => [styles.resendButton, pressed && styles.resendPressed, (sending || busy) && styles.resendOff]}
              onPress={onSend}
              disabled={sending || busy}
              accessibilityRole="button"
              accessibilityLabel="인증번호 다시 받기"
              accessibilityState={{ disabled: sending || busy, busy: sending }}
            >
              <Text style={styles.resendText}>{sending ? '보내는 중' : '인증번호 다시 받기'}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </StepCard>
  );
}
