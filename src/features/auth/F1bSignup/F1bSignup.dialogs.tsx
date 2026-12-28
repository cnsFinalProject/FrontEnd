// F1b 알림창 a1~a8, 피그마 1208 F1b 새 판 1648:360~432, 1746:50(a8), 1746:63(a8 확인 중), 주인 탁유진
// 머리 글: a1 「확인」, a2~a6 과 a8 「예외」, a7 은 없음(피그마대로). 피그마의 알림창 수달은 그리지 않는다(Sheet 캐릭터 없음, 12.10 결정).
// a2 본문은 피그마 「7일」 대신 「30분」(12.18 결정: 본인인증 전 가입 요청은 API 명세대로 30분이면 끝남).
// a2 는 포트원 본인인증 창이 실패나 취소로 끝났을 때도 연다(12.19 결정).

import { Text, View } from 'react-native';

import { duplicateBody } from '@/domain/signup';
import { Sheet } from '@/ui/Sheet';

import { styles } from './F1bSignup.styles';

/** a1 「이 아이디로 정하기」 → 가입 시작(API-USR-02) 뒤 s2, 「다시 정하기」 → s1 */
export function A1ConfirmId({
  visible,
  loginId,
  busy,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  loginId: string;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      tone="confirm"
      title={`${loginId}로 정할까요?`}
      body="상대가 나를 초대할 때 쓰는 아이디예요."
      primary={{ label: '이 아이디로 정하기', onPress: onConfirm, busy }}
      secondary={{ label: '다시 정하기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a5 LOGIN_ID_TAKEN. 「다시 정하기」 → s1 아이디 칸 */
export function A5IdTaken({ visible, onRetry }: { visible: boolean; onRetry: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="이미 쓰는 아이디예요"
      body={'다른 사람이 쓰고 있어요.\n다른 아이디를 정해 주세요.'}
      primary={{ label: '다시 정하기', onPress: onRetry }}
      onClose={onRetry}
    />
  );
}

/** a6 PASSWORD_POLICY. 「다시 정하기」 → s1 비밀번호 칸 */
export function A6PasswordRule({ visible, onRetry }: { visible: boolean; onRetry: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="비밀번호 규칙에 안 맞아요"
      body={'8자 이상, 영문 소문자, 숫자, 특수문자를\n섞어 주세요.'}
      primary={{ label: '다시 정하기', onPress: onRetry }}
      onClose={onRetry}
    />
  );
}

/** a2 본인인증 취소, IDENTITY_NOT_VERIFIED. 「다시 인증하기」 → s4 처음, 「나중에 하기」 → 창 닫기 */
export function A2NotVerified({ visible, onRetry, onClose }: { visible: boolean; onRetry: () => void; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="본인인증을 못 했어요"
      body={'인증 창이 닫혔거나 시간이 지났어요.\n30분 안에 안 하면 처음부터 다시 해야 해요.'}
      primary={{ label: '다시 인증하기', onPress: onRetry }}
      secondary={{ label: '나중에 하기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a3 UNDERAGE. 「확인」 → 창 닫기(가입 요청은 서버가 끝냄) */
export function A3Underage({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="아직 가입할 수 없어요"
      body={'바로바로는 만 19세부터 쓸 수 있어요.\n만 19세가 되면 다시 만나요.'}
      primary={{ label: '확인', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a4 DUPLICATE_IDENTITY. 「이 아이디로 로그인」 → F1g, 「비밀번호를 잊었어요」 → F1h s1, 바깥이나 뒤로 → F1a(가입 요청이 끝나 여기서 더 할 것이 없음) */
export function A4AlreadyJoined({
  visible,
  maskedLoginId,
  onLogin,
  onForgot,
  onClose,
}: {
  visible: boolean;
  maskedLoginId: string | undefined;
  onLogin: () => void;
  onForgot: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="이미 가입한 계정이 있어요"
      body={duplicateBody(maskedLoginId)}
      primary={{ label: '이 아이디로 로그인', onPress: onLogin }}
      secondary={{ label: '비밀번호를 잊었어요', onPress: onForgot }}
      onClose={onClose}
    />
  );
}

/** a7 같은 본인인증의 가입 대기가 있음(resumeLoginId). 「이어서 가입하기」 → F1c s1 */
export function A7ResumeSignup({ visible, loginId, onResume }: { visible: boolean; loginId: string; onResume: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="이전에 진행하던 가입이 있어요"
      body={
        <View style={styles.resumeBody}>
          <Text style={styles.dialogText}>같은 본인인증으로 시작한 가입이에요.</Text>
          <View style={styles.resumeBox}>
            <Text style={styles.resumeKey}>가입 중인 아이디</Text>
            <Text style={styles.resumeValue}>{loginId}</Text>
          </View>
        </View>
      }
      primary={{ label: '이어서 가입하기', onPress: onResume }}
      onClose={onResume}
    />
  );
}

/**
 * a8 서버가 본인인증 결과를 확인하지 못함(시간 초과, 연결 오류). 「다시 확인하기」 → 같은 본인인증 ID 로 다시 확인(누르는 동안 「확인하고 있어요」),
 * 「나중에 하기」 → F1a s1(가입 요청 기한은 늘지 않음)
 */
export function A8ResultUnknown({ visible, busy, onRecheck, onLater }: { visible: boolean; busy: boolean; onRecheck: () => void; onLater: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title={'본인인증 결과를\n확인하지 못했어요'}
      body={'일시적인 연결 문제일 수 있어요.\n잠시 뒤 다시 확인해 주세요.'}
      primary={{ label: busy ? '확인하고 있어요' : '다시 확인하기', onPress: onRecheck, busy }}
      secondary={{ label: '나중에 하기', onPress: onLater }}
      onClose={onLater}
    />
  );
}
