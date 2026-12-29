// F2d 찍기가 「쓸 수 없는 QR」로 거절되면 a1 인지 실제 화면으로 본다(shared/testing/renderScreen.ts).
// 명세 v0.6.77 은 JOIN_EXPIRED 하나로 준다. 서버가 바꾸기 전까지 옛 이름(이미 쓴 QR, 내 QR)도 같게 받는다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeScreens, openScreen, query, real } from '../../shared/testing/renderScreen.ts';

const mock = real<{ scanQr: unknown }>('api/mock/fixtures/connect');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => unknown }>('api/client');
const { scanQr } = mock;

test.afterEach(async () => {
  await closeScreens();
  mock.scanQr = scanQr;
});

for (const code of ['JOIN_EXPIRED', 'JOIN_ALREADY_USED', 'SELF_SCAN'])
  test(`찍기가 ${code} 면 a1 「이 QR은 쓸 수 없어요」이고, 같은 값은 다시 보내지 않는다`, async () => {
    let sent = 0;
    mock.scanQr = () => {
      sent += 1;
      throw apiError(code, '', 409);
    };
    const client = new query.QueryClient({ defaultOptions: { queries: { retry: false } } });
    const screen = await openScreen({ path: 'features/connect/joiner/F2dScanQr/F2dScanQr', name: 'F2dScanQr' }, { contractId: undefined }, client, 'android');
    const scan = () => (screen.parts('CameraView')[0] as { onBarcodeScanned?: (result: { data: string }) => void } | undefined)?.onBarcodeScanned;
    assert.ok(await screen.until(() => Boolean(scan())));
    await screen.run(() => scan()?.({ data: 'used-value' }));
    const sheet = () => screen.sheet() as { title: string; onClose: () => void } | undefined;
    assert.ok(await screen.until(() => sheet()?.title.replace('\n', ' ') === '이 QR은 쓸 수 없어요'));
    await screen.run(() => sheet()?.onClose());
    assert.ok(await screen.until(() => Boolean(scan())));
    await screen.run(() => scan()?.({ data: 'used-value' }));
    await screen.wait(500);
    assert.equal(sent, 1);
  });
