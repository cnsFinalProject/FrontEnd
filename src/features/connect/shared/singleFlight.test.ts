// 이슈 #26 완료 기준 「버튼을 빠르게 두 번 눌러도 요청은 한 번이다」를 검사한다.
// 1) useSingleFlight(src/lib) 를 실제 React 로 그려 같은 순간 두 번 부르면 한 번만 시작하는지
// 2) 연결 화면(F2a 방식 고르기, F2a, F2d)의 요청(.mutate)이 모두 useSingleFlight 잠금(once) 안에서만 나가는지(소스를 읽어 봄,
//    화면 파일은 React Native 를 불러와 node 로 그릴 수 없음)

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createElement, type ReactElement } from 'react';

import { useSingleFlight } from '../../../lib/useSingleFlight.ts';

type Once = ReturnType<typeof useSingleFlight>;

// 웹 빌드용 react-dom 의 서버 그리기로 훅을 한 번 그린다(react-dom 은 타입 패키지가 없어 require 로 부름)
const { renderToString } = createRequire(import.meta.url)('react-dom/server') as { renderToString: (element: ReactElement) => string };

/** 훅을 한 번 그려 돌려준 함수를 꺼낸다 */
function grabOnce(): Once {
  let grabbed: Once | undefined;
  function Probe() {
    grabbed = useSingleFlight();
    return null;
  }
  renderToString(createElement(Probe));
  assert.ok(grabbed);
  return grabbed;
}

test('useSingleFlight: 요청이 끝나기 전 두 번째 누르기는 시작하지 않고, 끝나면(onSettled) 다시 할 수 있다', () => {
  const once = grabOnce();
  const started: string[] = [];
  let finish: (() => void) | undefined;
  // 같은 순간 두 번 누름(isPending 이 아직 안 바뀐 그리기)
  once((done) => {
    started.push('첫 번째');
    finish = done;
  });
  once(() => started.push('두 번째'));
  assert.deepEqual(started, ['첫 번째']);
  // 첫 요청이 끝남(onSettled → done) → 다시 누르면 보낸다
  finish?.();
  once((done) => {
    started.push('세 번째');
    done();
  });
  assert.deepEqual(started, ['첫 번째', '세 번째']);
});

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

/**
 * 파일 안의 모든 .mutate( 가 once( 잠금 안에 있는지. 바로 앞의 once( 와 그 mutate 사이에 컴포넌트 수준 선언(2칸 들여쓴 const)이 없으면 안으로 본다.
 * endByMe(이유, (id, options) => x.mutate(...)) 처럼 잠금 안에서 부르는 도우미에 넘긴 것은 도우미 몸통에 once( 가 있는지 본다
 */
function mutatesOutsideOnce(source: string, helpers: string[] = []): number[] {
  const outside: number[] = [];
  for (const match of source.matchAll(/\.mutate\(/g)) {
    const at = match.index ?? 0;
    const lineStart = source.lastIndexOf('\n', at) + 1;
    const line = source.slice(lineStart, source.indexOf('\n', at));
    if (helpers.some((name) => line.includes(`${name}(`))) continue;
    const lastOnce = source.lastIndexOf('once(', at);
    const between = lastOnce < 0 ? source.slice(0, at) : source.slice(lastOnce, at);
    if (lastOnce < 0 || /\n {2}const /.test(between)) outside.push(source.slice(0, at).split('\n').length);
  }
  return outside;
}

function helperUsesOnce(source: string, name: string): boolean {
  const start = source.indexOf(`const ${name} = (`);
  assert.ok(start >= 0, `${name} 을 찾지 못함`);
  const end = source.indexOf('\n  };', start);
  return source.slice(start, end).includes('once((done)');
}

test('F2d: 찍기, 맞아요, 아니에요(거절), 끊기 요청은 모두 한 번에 하나(once) 안에서만 보낸다', () => {
  const source = read('../joiner/F2dScanQr/F2dScanQr.tsx');
  assert.ok(helperUsesOnce(source, 'endByMe'));
  assert.deepEqual(mutatesOutsideOnce(source, ['endByMe']), []);
  // 요청 없이 옮기기만 하는 「조건 쓰기」는 useNavigateOnce
  assert.match(source, /navigateOnce\(\(\) => leave\(\(\) => router\.replace\(\{ pathname: '\/contract\/\[id\]\/negotiate'/);
});

test('F2a: QR 닫기(끊기), 새 QR, 맞아요, 아니에요, 연결 끊기 요청은 모두 once 안에서만 보낸다', () => {
  const source = read('../starter/F2aShowQr/F2aShowQr.tsx');
  assert.ok(helperUsesOnce(source, 'endByMe'));
  assert.deepEqual(mutatesOutsideOnce(source, ['endByMe']), []);
});

test('F2b: 초대 보내기와 거두기 요청은 once 안에서만, 화면 옮기기는 한 번만', () => {
  const find = read('../starter/F2bInviteById/FindFlow.tsx');
  // 찾기는 아이디마다 한 번(findingId). 찾는 중에 아이디를 고치면 새로 찾을 수 있어야 해 once 로 잠그지 않는다
  assert.match(find, /if \(!loginId \|\| findingId\.current === loginId\) return;\s*findingId\.current = loginId;/);
  assert.deepEqual(mutatesOutsideOnce(find, ['find.mutate']), []);
  const wait = read('../starter/F2bInviteById/WaitFlow.tsx');
  assert.deepEqual(mutatesOutsideOnce(wait), []);
  assert.match(wait, /if \(leftRef\.current\) return;\s*leftRef\.current = true;/);
});

test('F2c: 로그인, 받기, 거절 요청은 once 안에서만, 화면 옮기기는 한 번만', () => {
  assert.deepEqual(mutatesOutsideOnce(read('../joiner/F2cOpenInvite/LoginFlow.tsx')), []);
  const open = read('../joiner/F2cOpenInvite/OpenFlow.tsx');
  assert.deepEqual(mutatesOutsideOnce(open), []);
  assert.match(open, /if \(leftRef\.current\) return;\s*leftRef\.current = true;/);
});

test('F2a 방식 고르기: 대면 + 빌려줘요(QR 만들기) 요청은 once 안에서만 보낸다', () => {
  assert.deepEqual(mutatesOutsideOnce(read('../starter/F2aChoose.tsx')), []);
});
