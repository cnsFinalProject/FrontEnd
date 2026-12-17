// F2d s1 QR 찍기, 피그마 1208 프론트 F2d 1258:26431 (12.10 틀), 빌리는 사람(찍는 쪽)
// 판 머리줄 「QR 찍기 1 / 4」, 「상대 폰의 QR을 찍어 주세요」, 카메라 네모(parts/ScanFrame), 개발 모드면 판 아래 목업 QR 값 입력(devInput).
// 찍으면 하단 고정 영역(구역 1) 띠 「도윤님 QR을 찍었어요」(F2dScanQr 의 footer).

import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { StepCard } from '@/ui/StepCard';

import { ScanFrame } from './parts/ScanFrame';
import { styles } from './S1ScanQr.styles';

type Props = {
  cameraActive: boolean;
  onScanned: (value: string) => void;
  /** 개발 모드에서만 넘긴다(src/dev/MockQrInput) */
  devInput?: ReactNode;
};

export function S1ScanQr({ cameraActive, onScanned, devInput }: Props) {
  return (
    <StepCard header={{ index: 1, total: 4, title: 'QR 찍기' }}>
      <Text style={styles.headline} accessibilityRole="header">
        {'상대 폰의 QR을\n찍어 주세요'}
      </Text>
      <ScanFrame active={cameraActive} onScanned={onScanned} />
      {devInput}
    </StepCard>
  );
}
