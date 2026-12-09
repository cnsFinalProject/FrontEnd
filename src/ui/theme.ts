// 디자인 토큰 · 처음 값: 진성민(프로토타입 src/ui/colors.js 그대로), 이후 주인: 탁유진
// 실제 부품(Button 등)은 src/ui/README.md 참고.

export const colors = {
  /** 바탕 크림 */
  cream: '#FDF5EC',
  /** 기본 글자 남색 */
  ink: '#101B38',
  /** 보조 글자 */
  muted: '#4E5448',
  /** 카키 강조 */
  khaki: '#7D835C',
  /** 주요 버튼 */
  action: '#4E5738',
  /** 구분선 */
  line: '#D5D4C5',
  /** 옅은 카키 바탕 */
  soft: '#E8EBDA',
  /** 카드 흰 바탕 */
  surface: '#FFFFFF',
  /** 주의(연체 등) 글자 */
  warning: '#9A5B24',
} as const;

/** app/_layout.tsx 에서 @expo-google-fonts/noto-sans-kr 로 불러온 글꼴 이름 */
export const fonts = {
  regular: 'NotoSansKR_400Regular',
  medium: 'NotoSansKR_500Medium',
  bold: 'NotoSansKR_700Bold',
} as const;
