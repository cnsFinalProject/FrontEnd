// F2b s1 아이디로 찾기(1 / 3), 피그마 1208 프론트 F2b 1258:25392, 주인 진성민
// 「상대 아이디」 칸(지우기 X, 「찾기」)과 찾은 사람(가린 이름, 아이디, 휴대폰 뒤 4자리).

import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { initialOf } from '@/ui/Avatar';
import { Field } from '@/ui/Field';
import { CheckMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { ClearIcon, PhoneIcon } from '../../shared/parts/ConnectIcons';
import { styles } from './F2bInviteById.styles';
import { type FoundInvitee, inviteePhone } from './hooks/inviteForm';

type Props = {
  text: string;
  onChangeText: (text: string) => void;
  onFind: () => void;
  canFind: boolean;
  finding: boolean;
  found: FoundInvitee | null;
};

export function S1FindById({ text, onChangeText, onFind, canFind, finding, found }: Props) {
  const locked = !canFind || finding;
  return (
    <StepCard header={{ index: 1, total: 3, title: '아이디로 찾기' }}>
      <Field
        label="상대 아이디"
        value={text}
        onChangeText={onChangeText}
        inputProps={{
          autoCapitalize: 'none',
          autoCorrect: false,
          spellCheck: false,
          autoComplete: 'off',
          textContentType: 'none',
          returnKeyType: 'search',
          onSubmitEditing: onFind,
        }}
        right={
          <View style={styles.fieldRight}>
            {text ? (
              <Pressable
                onPress={() => onChangeText('')}
                accessibilityRole="button"
                accessibilityLabel="아이디 지우기"
                style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
              >
                <View style={styles.clearMark}>
                  <ClearIcon size={size.sumCheck} color={colors.muted} />
                </View>
              </Pressable>
            ) : null}
            <Pressable
              onPress={onFind}
              disabled={locked}
              accessibilityRole="button"
              accessibilityLabel="찾기"
              accessibilityState={{ disabled: locked, busy: finding }}
              style={({ pressed }) => [styles.find, !canFind && styles.findOff, pressed && !locked && styles.pressed]}
            >
              <View style={styles.findFace}>
                {finding ? (
                  <ActivityIndicator size="small" color={colors.surface} accessibilityLabel="찾는 중" />
                ) : (
                  <Text style={styles.findText}>찾기</Text>
                )}
              </View>
            </Pressable>
          </View>
        }
      />
      {found ? (
        <View
          style={styles.found}
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={`찾은 사람 ${found.invitee.nameMasked}, 아이디 ${found.loginId}, 휴대폰 뒤 4자리 ${found.invitee.phoneLast4}`}
        >
          <View style={styles.foundAvatar}>
            <Text style={styles.foundInitial}>{initialOf(found.invitee.nameMasked)}</Text>
            <View style={styles.foundCheck}>
              <CheckMark size={size.checkIcon - 5} color={colors.surface} />
            </View>
          </View>
          <View style={styles.foundWho}>
            <Text style={styles.foundName}>{found.invitee.nameMasked}</Text>
            <Text style={styles.foundId}>{found.loginId}</Text>
          </View>
          <View style={styles.foundPhone}>
            <PhoneIcon size={size.sumCheck} color={colors.lend} />
            <Text style={styles.foundPhoneText}>{inviteePhone(found.invitee)}</Text>
          </View>
        </View>
      ) : null}
    </StepCard>
  );
}
