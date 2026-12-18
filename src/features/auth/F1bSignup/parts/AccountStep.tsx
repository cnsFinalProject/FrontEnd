// F1b s1 아이디와 비밀번호 만들기 판(1 / 5), 주인 탁유진
// 피그마 1208 F1b 새 판 1648:90 s1: 아이디(초록 「쓸 수 있는 아이디예요」), 비밀번호(알약 「8자 이상」, 「영문 소문자, 숫자, 특수문자 섞기」),
// 비밀번호 확인(「똑같아요」). 알약은 지키면 초록 + 체크, 아직이면 흰 + 회색 점.

import type { RefObject } from 'react';
import { Text, type TextInputInstance, View } from 'react-native';

import { passwordRuleState } from '@/domain/passwordRules';
import { LOGIN_ID_LOCKED_TEXT, LOGIN_ID_MAX, LOGIN_ID_OK_TEXT, SIGNUP_STEP_TITLE } from '@/domain/signup';
import { Field } from '@/ui/Field';
import { CheckMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { styles } from './SignupParts.styles';

type Props = {
  loginId: string;
  onLoginId: (value: string) => void;
  /** 아이디 칸에서 나갈 때(쓸 수 있는지 미리 확인) */
  onLoginIdBlur: () => void;
  /** 칸 아래 빨강(규칙 밖) */
  loginIdError?: string;
  /** API-USR-01 이 지금 아이디를 쓸 수 있다고 함 */
  loginIdOk: boolean;
  /** 가입 요청을 받아 아이디가 잠김(초록 글을 「이 아이디로 가입하고 있어요」로) */
  loginIdLocked: boolean;
  password: string;
  onPassword: (value: string) => void;
  confirm: string;
  onConfirm: (value: string) => void;
  confirmError?: string;
  confirmOk: boolean;
  onSubmit: () => void;
  disabled: boolean;
  loginIdRef: RefObject<TextInputInstance | null>;
  passwordRef: RefObject<TextInputInstance | null>;
  confirmRef: RefObject<TextInputInstance | null>;
};

const SECRET = {
  secureTextEntry: true,
  autoCapitalize: 'none',
  autoCorrect: false,
  spellCheck: false,
  autoComplete: 'new-password',
  textContentType: 'newPassword',
} as const;

function OkLine({ text }: { text: string }) {
  return (
    <View style={styles.okRow} accessibilityLiveRegion="polite">
      <CheckMark size={size.checkIcon} color={colors.okText} />
      <Text style={styles.okText}>{text}</Text>
    </View>
  );
}

function RuleChip({ label, ok }: { label: string; ok: boolean }) {
  return (
    <View style={[styles.rule, ok && styles.ruleOk]} accessible accessibilityLabel={`${label}, ${ok ? '지켰어요' : '아직이에요'}`}>
      {ok ? <CheckMark size={size.checkIcon} color={colors.ok} /> : <View style={styles.ruleDot} />}
      <Text style={[styles.ruleText, ok && styles.ruleTextOk]}>{label}</Text>
    </View>
  );
}

export function AccountStep(props: Props) {
  const { loginId, password, confirm, disabled } = props;
  const rules = passwordRuleState(password);
  const mixed = rules.lower && rules.digit && rules.special;
  return (
    <StepCard header={{ index: 1, total: 5, title: SIGNUP_STEP_TITLE.account }}>
      <View style={styles.block}>
        <Field
          label="아이디"
          value={loginId}
          onChangeText={props.onLoginId}
          placeholder="영문 소문자와 숫자 4~20자"
          maxLength={LOGIN_ID_MAX}
          error={props.loginIdError}
          disabled={disabled}
          inputRef={props.loginIdRef}
          inputProps={{
            autoCapitalize: 'none',
            autoCorrect: false,
            spellCheck: false,
            autoComplete: 'username-new',
            textContentType: 'username',
            returnKeyType: 'next',
            submitBehavior: 'submit',
            onBlur: props.onLoginIdBlur,
            onSubmitEditing: () => props.passwordRef.current?.focus(),
          }}
        />
        {props.loginIdLocked ? (
          <OkLine text={LOGIN_ID_LOCKED_TEXT} />
        ) : props.loginIdOk && !props.loginIdError ? (
          <OkLine text={LOGIN_ID_OK_TEXT} />
        ) : null}
      </View>
      <View style={styles.block}>
        <Field
          label="비밀번호"
          value={password}
          onChangeText={props.onPassword}
          disabled={disabled}
          inputRef={props.passwordRef}
          inputProps={{
            ...SECRET,
            returnKeyType: 'next',
            submitBehavior: 'submit',
            onSubmitEditing: () => props.confirmRef.current?.focus(),
          }}
        />
        <View style={styles.rules}>
          <RuleChip label="8자 이상" ok={rules.length} />
          <RuleChip label="영문 소문자, 숫자, 특수문자 섞기" ok={mixed} />
        </View>
      </View>
      <View style={styles.block}>
        <Field
          label="비밀번호 확인"
          value={confirm}
          onChangeText={props.onConfirm}
          error={props.confirmError}
          disabled={disabled}
          inputRef={props.confirmRef}
          inputProps={{ ...SECRET, returnKeyType: 'go', onSubmitEditing: props.onSubmit }}
        />
        {props.confirmOk ? <OkLine text="똑같아요" /> : null}
      </View>
    </StepCard>
  );
}
