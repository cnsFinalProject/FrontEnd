// 개발 모드 목업에서 연체 주소의 ?devState= 값을 화면까지 넘긴다(F8b 처음 구역 s2, s3), 주인 탁유진(12번).
// 역할 화면(RoleRoute)은 contract 만 받아서 값을 이 맥락으로 준다. 실제 빌드에서는 주소 값을 넣지 않는다(app 주소 파일)

import { createContext } from 'react';

export const OverdueDevContext = createContext<string | undefined>(undefined);
