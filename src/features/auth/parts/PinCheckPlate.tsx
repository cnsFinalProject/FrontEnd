// 지금 PIN 을 누르는 판, F1i s2 「PIN 6자리」(12.10 1649:1077)와 F10g s1 「지금 PIN」(12.10 1681:633), 주인 탁유진
// 금색 카드 안에 점 6개와 틀린 횟수 막대(「틀린 횟수 0/5, 5번 틀리면 잠겨요」, PinDots), 카드 아래 「PIN을 잊었어요」 → F1j.
// 끝난 판은 머리줄만(초록 체크 + done 글, F10g 「지금 PIN 확인됐어요」).
// sending(F1i 「보내는 중」 조각 1649:1288)이면 점 대신 「은행에 보내는 중이에요」, 「끝날 때까지 이 화면에서 기다려 주세요」.
// PIN 을 확인하는 동안(forgotOff)과 보내는 동안에는 「PIN을 잊었어요」를 누를 수 없다(늦은 응답이 F1j 위로 오지 않게, PR #52 코드레빗).
// 틀린 횟수는 서버 값(내 정보 pinFailedCount, 오류의 remainingAttempts)을 화면이 넘긴다.
// 12.20 갚기 s3(F6a 2308:311 「PIN 입력」 3 / 5)는 머리줄에 「n / N」(total)을, 점 카드 위에 보내는 돈 카드(top)를 더하고(탁유진 10번 더함),
// 「PIN을 잊었어요」를 흰 알약 버튼 133x40 으로(look="pill", 2308:331), 판 안 간격을 피그마대로(보내는 돈 카드 → 14 → 점 카드 → 16 → 알약) 그린다.

import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PIN_MAX_TRIES } from '@/domain/pinCheck';
import { PinDots } from '@/ui/PinDots';
import { StepCard } from '@/ui/StepCard';

import { styles } from './PinCheckPlate.styles';
import { styles as parts } from './SignupFinishParts.styles';

type Props = {
  /** 판 번호(F1i 2, F10g 1) */
  index: number;
  /** 머리줄 「n / N」의 N(12.20 갚기 「3 / 5」). 없으면 번호만 */
  total?: number;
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
  /** 점 카드 위에 더 그릴 것(12.20 갚기 s3 보내는 돈 카드). 없으면 점 카드부터 */
  top?: ReactNode;
  /** 「PIN을 잊었어요」 모양: link 올리브 글자(기본, 12.10 F1i, F10g), pill 흰 알약 버튼(12.20 갚기 s3) */
  look?: 'link' | 'pill';
};

export function PinCheckPlate({ index, total, title, lead, filled, used, onForgot, done, sending = false, forgotOff = false, top = null, look = 'link' }: Props) {
  const linkOff = sending || forgotOff;
  const pill = look === 'pill';
  if (done) return <StepCard header={{ index, total, title: done, done: true }}>{null}</StepCard>;
  const plate = (
    <>
      {top}
      <View style={[parts.pinCard, pill && top !== null && styles.pinCardAfterTop]}>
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
        style={({ pressed }) =>
          pill
            ? [styles.pill, pressed && styles.pillPressed, linkOff && styles.linkOff]
            : [styles.link, pressed && styles.linkPressed, linkOff && styles.linkOff]
        }
        accessibilityRole={pill ? 'button' : 'link'}
        // 흰 알약은 피그마 높이 40 이라 위아래 2씩 더 눌리게 해 누름 칸 44 를 맞춘다
        hitSlop={pill ? { top: 2, bottom: 2 } : undefined}
        accessibilityState={{ disabled: linkOff }}
        accessibilityHint="본인인증 뒤 새 PIN을 정해요"
      >
        <Text style={pill ? styles.pillText : styles.linkText}>PIN을 잊었어요</Text>
      </Pressable>
    </>
  );
  // 흰 알약 모양은 판 안 간격을 피그마 값으로 정하려고 한 덩어리로 넣는다(판 기본 사이 12 대신 14, 16)
  return <StepCard header={{ index, total, title }}>{pill ? <View>{plate}</View> : plate}</StepCard>;
}
