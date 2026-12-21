// 지금 PIN 을 누르는 판, F1i s2 「PIN 6자리」(12.10 1649:1077)와 F10g s1 「지금 PIN」(12.10 1681:633), 주인 탁유진
// 금색 카드 안에 점 6개와 틀린 횟수 막대(「틀린 횟수 0/5, 5번 틀리면 잠겨요」, PinDots), 카드 아래 「PIN을 잊었어요」 → F1j.
// 끝난 판은 머리줄만(초록 체크 + done 글, F10g 「지금 PIN 확인됐어요」).
// sending(F1i 「보내는 중」 조각 1649:1288)이면 점 대신 「은행에 보내는 중이에요」, 「끝날 때까지 이 화면에서 기다려 주세요」.
// PIN 을 확인하는 동안(forgotOff)과 보내는 동안에는 「PIN을 잊었어요」를 누를 수 없다(늦은 응답이 F1j 위로 오지 않게, PR #52 코드레빗).
// 틀린 횟수는 서버 값(내 정보 pinFailedCount, 오류의 remainingAttempts)을 화면이 넘긴다.

import { Pressable, Text, View } from 'react-native';

import { PIN_MAX_TRIES } from '@/domain/pinCheck';
import { PinDots } from '@/ui/PinDots';
import { StepCard } from '@/ui/StepCard';

import { styles } from './PinCheckPlate.styles';
import { styles as parts } from './SignupFinishParts.styles';

type Props = {
  /** 판 번호(F1i 2, F10g 1) */
  index: number;
  /** 판 이름(F1i 「PIN 6자리」, F10g 「지금 PIN」) */
  title: string;
  /** 카드 위 큰 줄(F10g 「지금 PIN을 입력해 주세요」). F1i 는 없음 */
  lead?: string;
  /** 찬 점 개수 */
  filled: number;
  /** 틀린 횟수(0~5) */
  used: number;
  /** 「PIN을 잊었어요」 → F1j. 보내는 중이면 누를 수 없다 */
  onForgot: () => void;
  /** 끝난 판의 머리줄 글. 주면 접힌 한 줄로 그린다 */
  done?: string;
  /** F1i 보내는 중 */
  sending?: boolean;
  /** PIN 을 확인하는 중: 「PIN을 잊었어요」만 잠근다(점은 그대로) */
  forgotOff?: boolean;
};

export function PinCheckPlate({ index, title, lead, filled, used, onForgot, done, sending = false, forgotOff = false }: Props) {
  const linkOff = sending || forgotOff;
  if (done) return <StepCard header={{ index, title: done, done: true }}>{null}</StepCard>;
  return (
    <StepCard header={{ index, title }}>
      <View style={parts.pinCard}>
        {sending ? (
          <>
            <Text style={parts.pinLead} accessibilityLiveRegion="polite">
              은행에 보내는 중이에요
            </Text>
            <Text style={styles.sendingSub}>끝날 때까지 이 화면에서 기다려 주세요</Text>
          </>
        ) : (
          <>
            {lead ? <Text style={parts.pinLead}>{lead}</Text> : null}
            <PinDots filled={filled} tries={{ used, max: PIN_MAX_TRIES }} />
          </>
        )}
      </View>
      <Pressable
        onPress={onForgot}
        disabled={linkOff}
        style={({ pressed }) => [styles.link, pressed && styles.linkPressed, linkOff && styles.linkOff]}
        accessibilityRole="link"
        accessibilityState={{ disabled: linkOff }}
        accessibilityHint="본인인증 뒤 새 PIN을 정해요"
      >
        <Text style={styles.linkText}>PIN을 잊었어요</Text>
      </Pressable>
    </StepCard>
  );
}
