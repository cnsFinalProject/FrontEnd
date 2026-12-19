// 테스트 인증 창(목업 모드), 주인 탁유진
// 목업 모드에 포트원 상점 ID 와 채널 키가 없으면 「본인인증 하기」가 포트원 창 대신 이 창을 연다(src/lib/identity.ts, 12.19 사용자 결정).
// 피그마 F1b s4 「포트원 인증 창 (테스트)」의 「테스트 인증 창, 실제 본인인증이 아니에요」를 맨 위에 보인다(AGENTS.md).
// 입력은 12.19 전 앱 안 본인인증 판과 같다: 통신사, 이름, 생년월일, 휴대폰 + 「인증번호 받기」 → 노랑 카드(6칸, 3분 막대).
// 아무것도 보내지 않는다. 숫자 6자리면 「인증 완료」로 닫히고, 결과는 목업이 받는다(「본인인증 창 실패」 스위치는 그 뒤에 본다).
// 칸에는 피그마 예시 값(박도윤)을 미리 넣어 둔다. 실제 이름과 번호를 넣지 않아도 되게(테스트 데이터는 가짜 값만).
// 창 자리는 app/(auth)/_layout.tsx 에 하나 둔다. 「취소」, 뒤로, 안드로이드 뒤로 버튼, 웹 Esc 는 취소로 끝난다.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Modal, Pressable, Text, type TextInputInstance, View } from 'react-native';

import {
  canRequestCode,
  CODE_LENGTH,
  CODE_TTL_MS,
  codeTimeRatio,
  formatBirthDate,
  formatPhone,
  type IdentityForm,
  localToday,
} from '@/domain/identityForm';
import { formatClock } from '@/domain/remaining';
import { closeTestIdentityWindow, getTestIdentityOpenId, registerTestIdentityHost, subscribeTestIdentity } from '@/lib/testIdentity';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { CheckMark } from '@/ui/Marks';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';
import { useNow } from '@/ui/useNow';

import { CarrierSelect } from './CarrierSelect';
import { CodeCells } from './CodeCells';
import { styles } from './TestIdentityWindow.styles';

/** 피그마 F1b s4 예시 값(가짜 값) */
const SAMPLE: IdentityForm = { carrier: 'SKT', name: '박도윤', birthDate: '1999.04.12', phone: '010-1234-2280' };

/** 창 자리: 열린 창 번호가 있으면 창을 그린다. 번호가 바뀌면(새로 열림) 입력칸이 새로 시작한다 */
export function TestIdentityWindow() {
  const openId = useSyncExternalStore(subscribeTestIdentity, getTestIdentityOpenId, getTestIdentityOpenId);
  useEffect(() => registerTestIdentityHost(), []);
  if (openId === 0) return null;
  return <TestIdentitySheet key={openId} />;
}

function TestIdentitySheet() {
  const [form, setForm] = useState<IdentityForm>(SAMPLE);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const codeRef = useRef<TextInputInstance>(null);
  const now = useNow(1000);
  const leftMs = sentAt === null ? null : Math.max(0, sentAt + CODE_TTL_MS - now);
  const sent = sentAt !== null;
  const expired = leftMs === 0;
  const canSend = canRequestCode(form, localToday());
  const canFinish = sent && !expired && code.length === CODE_LENGTH;

  // 「인증번호 받기」, 「인증번호 다시 받기」: 테스트 창이라 아무것도 보내지 않고 3분을 새로 센다
  const send = () => {
    setSentAt(Date.now());
    setCode('');
  };

  // 보낸 뒤 6칸으로 바로 옮겨 숫자를 받게 한다
  useEffect(() => {
    if (sentAt !== null) codeRef.current?.focus();
  }, [sentAt]);

  const cancel = () => closeTestIdentityWindow(false);
  const finish = () => {
    if (canFinish) closeTestIdentityWindow(true);
  };

  const footer = (
    <View style={styles.footer}>
      <Button label="인증 완료" onPress={finish} disabled={!canFinish} />
      <Button label="취소" kind="text" onPress={cancel} />
    </View>
  );

  return (
    <Modal visible animationType="slide" onRequestClose={cancel}>
      <View style={styles.root} accessibilityViewIsModal>
        <Page title="본인인증" onBack={cancel} footer={footer}>
          <Text style={styles.testNote}>테스트 인증 창, 실제 본인인증이 아니에요</Text>
          <StepCard title="본인 정보를 확인해요">
            <View style={styles.fields}>
              <CarrierSelect value={form.carrier} onChange={(carrier) => setForm({ ...form, carrier })} disabled={sent} />
              <Field
                label="이름"
                value={form.name}
                onChangeText={(name) => setForm({ ...form, name })}
                disabled={sent}
                inputProps={{ autoComplete: 'off', autoCorrect: false, returnKeyType: 'next' }}
              />
              <Field
                label="생년월일"
                value={form.birthDate}
                onChangeText={(text) => setForm({ ...form, birthDate: formatBirthDate(text) })}
                placeholder="1999.04.12"
                maxLength={10}
                disabled={sent}
                inputProps={{ keyboardType: 'number-pad', inputMode: 'numeric', autoComplete: 'off' }}
              />
              <View style={styles.phoneRow}>
                <View style={styles.phoneField}>
                  <Field
                    label="휴대폰"
                    value={form.phone}
                    onChangeText={(text) => setForm({ ...form, phone: formatPhone(text) })}
                    placeholder="010-1234-5678"
                    maxLength={13}
                    disabled={sent}
                    inputProps={{ keyboardType: 'phone-pad', inputMode: 'tel', autoComplete: 'off' }}
                  />
                </View>
                {sent ? (
                  <View style={styles.sentChip} accessible accessibilityLabel="인증번호를 보냈어요">
                    <CheckMark size={size.checkIcon} color={colors.ok} />
                    <Text style={styles.sentText}>보냈어요</Text>
                  </View>
                ) : (
                  <Pressable
                    style={[styles.sendButton, !canSend && styles.sendOff]}
                    onPress={send}
                    disabled={!canSend}
                    accessibilityRole="button"
                    accessibilityLabel="인증번호 받기"
                    accessibilityState={{ disabled: !canSend }}
                  >
                    <Text style={[styles.sendText, !canSend && styles.sendTextOff]}>인증번호 받기</Text>
                  </Pressable>
                )}
              </View>
            </View>
            {sent ? (
              <View style={styles.codeCard}>
                <Text style={styles.label}>인증번호 6자리</Text>
                <CodeCells value={code} onChange={setCode} disabled={expired} inputRef={codeRef} />
                <Text style={styles.codeHelp}>테스트 창이라 아무 숫자 6자리나 넣으면 돼요</Text>
                {expired ? (
                  <Text style={styles.expired}>인증 시간이 지났어요. 인증번호를 다시 받아 주세요.</Text>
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
                    style={({ pressed }) => [styles.resendButton, pressed && styles.resendPressed]}
                    onPress={send}
                    accessibilityRole="button"
                    accessibilityLabel="인증번호 다시 받기"
                  >
                    <Text style={styles.resendText}>인증번호 다시 받기</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </StepCard>
          <Text style={styles.realNote}>실제 서비스에서는 이 창에서 통신사나 인증 앱을 골라요</Text>
        </Page>
      </View>
    </Modal>
  );
}
