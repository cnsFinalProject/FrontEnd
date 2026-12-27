// 알림창 카드의 아래 여백: 버튼이 하나면 16, 글자 버튼이 있으면 8. 실제 Sheet.tsx 와 Sheet.styles.ts 를 돌리고 그리기만 가짜로 한다.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import ts from 'typescript';

import * as theme from './theme.ts';

type Style = Record<string, unknown>;

const nodeRequire = createRequire(import.meta.url);
const { createElement } = nodeRequire('react') as typeof import('react');
const { renderToStaticMarkup } = nodeRequire('react-dom/server') as { renderToStaticMarkup: (element: unknown) => string };

let content: unknown;
const pass = ({ children }: { children?: unknown }) => (typeof children === 'function' ? null : children);
const reactNative = {
  ActivityIndicator: () => null,
  Modal: pass,
  Pressable: () => null,
  ScrollView: (props: { contentContainerStyle: unknown }) => {
    content = props.contentContainerStyle;
    return null;
  },
  StyleSheet: { create: (styles: unknown) => styles, absoluteFill: {} },
  Text: () => null,
  View: pass,
};
const FAKES: Record<string, unknown> = {
  'react-native': reactNative,
  './Otter': { Otter: () => null },
  './textWrap': {},
  './theme': theme,
  './toast': { useToastStore: (pick: (state: object) => unknown) => pick({ pushOverlay: () => undefined, popOverlay: () => undefined }) },
  './ToastHost': { ToastHost: () => null },
};

function load(file: string): Record<string, unknown> {
  const options = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX };
  const code = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), { compilerOptions: options }).outputText;
  const module = { exports: {} as Record<string, unknown> };
  const require = (name: string) => FAKES[name] ?? (name === './Sheet.styles' ? load('./Sheet.styles.ts') : nodeRequire(name));
  new Function('require', 'module', 'exports', code)(require, module, module.exports);
  return module.exports;
}

const Sheet = load('./Sheet.tsx').Sheet as Parameters<typeof createElement>[0];
const action = { label: '확인', onPress: () => undefined };

/** 알림창을 그려 카드 안쪽 모양 값을 합친다(뒤의 것이 이긴다) */
function contentOf(props: object): Style {
  renderToStaticMarkup(createElement(Sheet, { visible: true, title: '제목', body: '본문', primary: action, onClose: action.onPress, ...props } as never));
  return Object.assign({}, ...(content as (Style | false | undefined)[]).filter(Boolean)) as Style;
}

test('버튼이 하나면 아래 여백 16', () => {
  assert.equal(contentOf({}).paddingBottom, 16);
  // 조건에 따라 보조 버튼을 undefined 로 넘기는 화면(F3a, F3b, F6a)도 하나로 본다
  assert.equal(contentOf({ secondary: undefined }).paddingBottom, 16);
});

test('글자 버튼이 있으면 아래 여백은 그대로 8', () => {
  assert.equal(contentOf({ secondary: action }).paddingBottom, 8);
  assert.equal(contentOf({ tertiary: action }).paddingBottom, 8);
  assert.equal(contentOf({ secondary: action, tertiary: { ...action, label: '나중에' } }).paddingBottom, 8);
});

test('수달이 있어도 위 여백 36 은 그대로이고 아래만 바뀐다', () => {
  assert.deepEqual([contentOf({ otter: 'peekSweat' }).paddingTop, contentOf({ otter: 'peekSweat' }).paddingBottom], [36, 16]);
  assert.equal(contentOf({ otter: 'peekSweat', secondary: action }).paddingBottom, 8);
  assert.equal(contentOf({}).paddingTop, 26);
});
