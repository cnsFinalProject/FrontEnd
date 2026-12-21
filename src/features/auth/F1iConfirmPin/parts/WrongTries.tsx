// F1i 갚기 모양 a1 「PIN이 맞지 않아요」 제목 아래 내용, 12.20 F6a a1 2308:872~878, 2308:869, 주인 탁유진
// 틀린 횟수 막대 5칸(틀린 만큼 앞에서부터 빨강), 빨간 「틀린 횟수 2/5」, 설명 「3번 더 틀리면⏎송금과 갚기가 잠겨요.」(피그마 줄바꿈 그대로).
// 알림창(Sheet) body 에 넘겨 쓴다(F1iConfirmPin.dialogs A1WrongPin repay). 대여 송금(F4f)과 F10g 의 a1 은 12.10 글 모양 그대로다.
// 틀린 횟수는 서버 값이다(F1i 가 남은 횟수나 내 정보로 셈, domain/pinCheck triesUsed). 막대는 그림이라 읽기 도구는 글만 읽는다.

import { Text, View } from 'react-native';

import { PIN_MAX_TRIES, triesCountText, wrongPinText } from '@/domain/pinCheck';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './WrongTries.styles';

export function WrongTries({ used }: { used: number }) {
  const count = Math.min(Math.max(used, 0), PIN_MAX_TRIES);
  return (
    <View style={styles.root}>
      <View style={styles.bar} aria-hidden>
        {Array.from({ length: PIN_MAX_TRIES }, (_, index) => (
          <View key={index} style={[styles.cell, index < count ? styles.cellOn : styles.cellOff]} />
        ))}
      </View>
      <Text style={styles.count}>{triesCountText(count)}</Text>
      <Text style={[styles.text, keepAll]} {...hangulWord}>
        {wrongPinText(count, true)}
      </Text>
    </View>
  );
}
