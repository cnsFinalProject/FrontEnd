// F1d s3 가입 완료 타일, 피그마 1208 F1d 새 판 1681:595: 이름(원은 다른 화면과 같이 성을 뺀 「도」, 피그마는 「박」), 주계좌(원 「모」, 가린 번호), PIN 설정(자물쇠), 줄마다 초록 체크.
// 주인 탁유진

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import type { AccountView } from '@/types';
import { initialOf } from '@/ui/Avatar';
import { CheckMark, LockMark } from '@/ui/Marks';
import { colors, size } from '@/ui/theme';

import { styles } from './SignupFinishParts.styles';

function Row({ icon, title, meta }: { icon: ReactNode; title: string; meta?: string }) {
  return (
    <View style={styles.doneRow} accessible accessibilityLabel={`${title}${meta ? `, ${meta}` : ''}, 마침`}>
      <View style={styles.doneIcon} aria-hidden>
        {icon}
      </View>
      <View style={styles.doneWords}>
        <Text style={styles.doneName}>{title}</Text>
        {meta ? <Text style={styles.doneMeta}>{meta}</Text> : null}
      </View>
      <CheckMark size={size.icon - 4} color={colors.ok} />
    </View>
  );
}

export function SignupDoneTile({ name, account }: { name: string; account: AccountView }) {
  return (
    <View style={styles.doneTile}>
      {/* 이름을 못 읽었으면(내 정보 실패) 이름 줄은 그리지 않는다 */}
      {name ? (
        <>
          <Row icon={<Text style={styles.doneIconText}>{initialOf(name)}</Text>} title={name} />
          <View style={styles.doneDivider} />
        </>
      ) : null}
      <Row icon={<Text style={styles.doneIconText}>{account.bankName.slice(0, 1)}</Text>} title={account.productName} meta={account.maskedNumber} />
      <View style={styles.doneDivider} />
      <Row icon={<LockMark size={size.icon - 4} color={colors.action} />} title="PIN 설정" />
    </View>
  );
}
