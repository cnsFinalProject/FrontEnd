// 가입 주계좌 타일(F1c s1, s4)의 칩이 상품 이름을 가리지 않는지 그린 구조로 본다. 폭 320 과 390 의 실제 모양은 브라우저로 본다. 주인 탁유진 (4.2.2)

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import type { ReactElement, ReactNode } from 'react';

import { closeScreens, openScreen, query } from '../../connect/shared/testing/renderScreen.ts';

const account = { accountRef: 'test', bankCode: '000', bankName: '시험은행', productName: '시험은행 아주 긴 이름의 입출금 통장', maskedNumber: '000-***-***000' };

afterEach(closeScreens);

/** 요소 안의 글을 모두 모은다. 칩(PassChip)은 글을 text 로 받는다 */
function words(node: ReactNode): string[] {
  if (Array.isArray(node)) return node.flatMap(words);
  if (typeof node === 'string') return [node];
  if (typeof node !== 'object' || node === null || !('props' in node)) return [];
  const { children, text } = (node as ReactElement<{ children?: ReactNode; text?: string }>).props;
  return [...(text ? [text] : []), ...words(children)];
}

for (const [chip, label] of [
  ['owner', '본인 명의'],
  ['main', '주계좌'],
] as const) {
  test(`「${label}」 칩은 상품 이름과 한 줄에 제 자리를 차지하고, 계좌번호 줄은 따로다. 긴 이름은 낱말 단위로 두 줄까지`, async () => {
    const screen = await openScreen({ path: 'features/auth/parts/SignupAccountTile', name: 'SignupAccountTile' }, { account, chip }, new query.QueryClient());
    const rows = screen.parts('View').map((part) => words(part.children as ReactNode));
    assert.ok(rows.some((row) => row.length === 2 && row[0] === account.productName && row[1] === label), '이름과 칩만 든 줄');
    const name = screen.parts('Text').find((part) => part.children === account.productName);
    assert.equal(name?.numberOfLines, 2);
    assert.equal(name?.lineBreakStrategyIOS, 'hangul-word');
    assert.equal(screen.parts('Text').find((part) => part.children === account.maskedNumber)?.numberOfLines, 1);
  });
}
