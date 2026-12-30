// 도우미 켜기(API-AI-02)가 진짜 서버로 보내는 동의 버전. 주인 탁유진
// client.ts 는 읽을 때 목업 여부를 정하므로 값을 넣은 뒤에 화면을 읽는다(signTransport.test.ts 와 같은 방식). 목업에서 켜기는 F5dHelper.test.ts, F5cBorrowerDetail.test.ts

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ASSISTANT_CONSENT_VERSION } from '../domain/helper.ts';
import { closeScreens, openScreen, query } from '../features/connect/shared/testing/renderScreen.ts';

process.env.EXPO_PUBLIC_USE_MOCK = '0';
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';

type Press = { accessibilityLabel?: string; onPress?: () => void };

test('동의 버전은 v1, 서버가 받는 20자 안', () => {
  assert.equal(ASSISTANT_CONSENT_VERSION, 'v1');
  assert.ok(ASSISTANT_CONSENT_VERSION.length <= 20);
});

test('b1 「켜기」는 실서버에서도 막히지 않고 consentVersion v1 을 보낸다', async () => {
  const bodies: unknown[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (String(url).endsWith('/assistant/settings') && init?.method === 'PUT') bodies.push(JSON.parse(String(init.body)));
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
  try {
    const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
    const screen = await openScreen({ path: 'features/helper/borrower/F5dHelper/B1Consent', name: 'B1Consent' }, { lenderNames: [], tabSpace: 78, onLater: () => undefined }, client);
    await screen.run(() => (screen.parts('Pressable') as Press[]).find((part) => part.accessibilityLabel?.startsWith('거래내역 읽기에 동의해요'))?.onPress?.());
    await screen.press('도우미 켜기');
    await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
    assert.ok(await screen.until(() => bodies.length > 0));
    assert.deepEqual(bodies, [{ enabled: true, consentVersion: 'v1' }]);
  } finally {
    await closeScreens();
    globalThis.fetch = original;
  }
});
