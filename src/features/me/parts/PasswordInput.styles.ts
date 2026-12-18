// PasswordInput 모양: 눈 버튼은 아이콘 24, 누르는 자리 44(hitSlop 로 넓힘). 주인 탁유진

import { StyleSheet } from 'react-native';

import { size } from '@/ui/theme';

export const styles = StyleSheet.create({
  eye: { width: size.icon, height: size.icon, alignItems: 'center', justifyContent: 'center' },
});
