// F2d s1 카메라 네모: 금색 판 안 검은 칸 + 노랑 모서리 4개 + 가운데 노랑 선 + 「네모 안에 QR을 맞춰요」, 주인 진성민
// 피그마 1208 프론트 F2d 1258:26431 s1(12.10 틀). 카메라는 active 일 때만 켠다(화면이 보이고, 앱이 앞에 있고, 찍기 전).
// 카메라 권한이 없으면 같은 판 안에 안내와 버튼(사용자 12.17 결정 3, 피그마에 없는 구역 변형):
// 「카메라를 쓸 수 있게 해 주세요」 + 「QR을 찍으려면 카메라 권한이 필요해요.」 + 「카메라 허용하기」(다시 물을 수 있을 때) / 「설정 열기」(물을 수 없을 때).
// 처음 들어와 아직 묻지 않았으면(undetermined) 한 번 바로 묻는다. 웹에서 권한 창을 닫으면 다시 undetermined 가 되므로,
// 한 번 묻고 답을 받은 뒤에는 undetermined 여도 「카메라 허용하기」를 보인다(hooks/scanStage.ts cameraPermissionView). 「설정 열기」로 설정에 다녀오면 화면은 그대로 남아 있으므로
// 앱이 다시 앞(active)으로 올 때 권한을 다시 읽는다(useCameraPermissions 는 처음 한 번만 읽음). 읽은 값은 화면(onScanned)이 거르고 보낸다(hooks/scanStage.ts scanDecision).

import { type BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Text, View } from 'react-native';

import { Button } from '@/ui/Button';

import { cameraPermissionView } from '../hooks/scanStage';
import { styles } from './ScanFrame.styles';

type Props = {
  /** 카메라를 켤지(보이는 화면, 앞에 있는 앱, 찍기 전) */
  active: boolean;
  onScanned: (value: string) => void;
};

const QR_ONLY = { barcodeTypes: ['qr' as const] };

export function ScanFrame({ active, onScanned }: Props) {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  // 설정에서 권한을 바꾸고 돌아오면 다시 읽는다(안드로이드 「다시 묻지 않음」 뒤 「설정 열기」)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });
    return () => subscription.remove();
  }, [getPermission]);
  // 처음 들어와 아직 묻지 않았으면 한 번만 바로 묻는다(대면 + 빌려요를 골라 찍으러 온 화면이라서)
  const asked = useRef(false);
  // 한 번 묻고 답을 받음(창을 닫았어도). 그 뒤 undetermined 면 빈 칸 대신 「카메라 허용하기」
  const [answered, setAnswered] = useState(false);
  const ask = useCallback(() => {
    void requestPermission()
      .catch(() => undefined)
      .then(() => setAnswered(true));
  }, [requestPermission]);
  useEffect(() => {
    if (!active || asked.current || !permission || permission.granted || permission.status !== 'undetermined') return;
    asked.current = true;
    ask();
  }, [active, permission, ask]);

  const view = cameraPermissionView(permission, answered, Platform.OS === 'web');
  if (view !== 'camera') {
    const canAsk = view === 'ask';
    return (
      <View style={styles.card}>
        <View style={styles.denied}>
          <Text style={styles.deniedTitle} accessibilityRole="header">
            카메라를 쓸 수 있게 해 주세요
          </Text>
          <Text style={styles.deniedBody}>QR을 찍으려면 카메라 권한이 필요해요.</Text>
          {canAsk ? (
            <Button label="카메라 허용하기" onPress={ask} />
          ) : (
            <Button label="설정 열기" onPress={() => void Linking.openSettings()} />
          )}
        </View>
      </View>
    );
  }

  const cameraOn = active && Boolean(permission?.granted);
  return (
    <View style={styles.card}>
      <View style={styles.box} accessible accessibilityLabel="QR 찍는 칸">
        {cameraOn ? (
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={QR_ONLY}
            onBarcodeScanned={(result: BarcodeScanningResult) => onScanned(result.data)}
          />
        ) : null}
        <View style={styles.marks} pointerEvents="none" aria-hidden>
          <View style={[styles.corner, styles.topLeft]} />
          <View style={[styles.corner, styles.topRight]} />
          <View style={[styles.corner, styles.bottomLeft]} />
          <View style={[styles.corner, styles.bottomRight]} />
          <View style={styles.line} />
        </View>
      </View>
      <Text style={styles.caption}>네모 안에 QR을 맞춰요</Text>
    </View>
  );
}
