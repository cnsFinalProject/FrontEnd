// F2c s1 로그인 전 초대 안내, s1b 로그인하고 초대 열기(1 / 3), 피그마 1208 프론트 F2c 1258:26035, 주인 진성민
// 로그인 전에는 API 를 부르지 않는다(API-CTR-12). 보낸 사람 이름 일부는 카카오톡 문구에만 있고 앱이 받을 길이 없어 이름 없이 쓴다(src/api/MISSING.md).
// s1b 의 칸 규칙과 오류 글은 F1g(아이디로 로그인)와 같은 함수를 쓴다.

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { LockMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { DownIcon, MailIcon } from '../../shared/parts/ConnectIcons';
import { styles } from './F2cOpenInvite.styles';

/** children 이 있으면 s1b(카드 아래로 로그인 칸이 펼쳐짐) */
export function S1LoginFirst({ children }: { children?: ReactNode }) {
  return (
    <StepCard header={{ index: 1, total: 3, title: '로그인 전 초대 안내' }}>
      <View style={styles.invite}>
        <View style={styles.inviteTop}>
          <View style={styles.inviteMark} aria-hidden>
            <MailIcon size={size.icon + 2} color={colors.surface} />
          </View>
          <Text style={[styles.inviteTitle, keepAll]} {...hangulWord}>
            나에게 온 초대예요
          </Text>
        </View>
        <View style={styles.inviteLock}>
          <LockMark size={size.sumCheck} color={colors.lend} />
          <Text style={[styles.inviteLockText, keepAll]} {...hangulWord}>
            금액과 조건은 로그인하면 보여요
          </Text>
        </View>
      </View>
      {children ? (
        <>
          <View style={styles.loginLead}>
            <DownIcon size={size.sumCheck} color={colors.lend} />
            <Text style={styles.loginLeadText}>아이디로 로그인</Text>
          </View>
          <View style={styles.login}>{children}</View>
        </>
      ) : null}
    </StepCard>
  );
}
