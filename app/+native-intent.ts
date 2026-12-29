// 밖에서 들어온 주소를 화면으로 바꾸기 전에 거르는 곳(expo-router 규칙 파일, 휴대폰 앱만), 주인 탁유진
// 지금은 카카오에서 돌아온 주소만 거른다(src/lib/kakaoReturn.ts)

import type { NativeIntent } from 'expo-router';

import { screenForSystemPath } from '@/lib/kakaoReturn';

export const redirectSystemPath: NonNullable<NativeIntent['redirectSystemPath']> = ({ path, initial }) => screenForSystemPath(path, initial);
