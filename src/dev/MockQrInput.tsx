// 개발 모드 「목업 QR 값」 입력, 주인 진성민
// 웹이나 카메라 없는 기기에서 F2d s1 찍기를 확인하려고 값을 직접 넣어 찍는다. 화면은 __DEV__ 일 때만 붙인다(실제 빌드에는 그려지지 않음).
// 기본값은 목업이 띄우지 않은 값이라 박도윤이 띄운 QR 로 받는다. F2a 에서 띄운 값(mock-qr-5001-…)을 넣으면 a1(내 QR), 같은 값을 다시 찍으면 「맞아요」 전에는 같은 연결, 그 뒤에는 a1(명세 v0.6.77 은 둘 다 JOIN_EXPIRED).

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { spacing } from '@/ui/theme';

const DEFAULT_VALUE = 'mock-qr-doyun-1';

export function MockQrInput({ onScan, disabled }: { onScan: (value: string) => void; disabled?: boolean }) {
  const [value, setValue] = useState(DEFAULT_VALUE);
  return (
    <View style={styles.root}>
      <Field label="목업 QR 값 (개발 모드)" value={value} onChangeText={setValue} inputProps={{ autoCapitalize: 'none', autoCorrect: false }} />
      <Button kind="white" label="이 값으로 찍기" onPress={() => onScan(value)} disabled={disabled} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { gap: spacing.s } });
