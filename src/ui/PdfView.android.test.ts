// 안드로이드 PDF 보기와 임시 파일을 실제 부품으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 가짜는 둘뿐이다: 파일 시스템(expo-file-system)은 메모리, 그리는 부품(react-native-pdf-renderer)은 받은 값만 기록. 실제 그리기는 안드로이드 기기에서 본다.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { closeScreens, fakePackage, openScreen, query, real } from '../features/connect/shared/testing/renderScreen.ts';
import type * as PdfFile from '../lib/pdfFile.ts';
import type * as Session from '../lib/session.ts';

const CACHE = 'file:///data/user/0/app/cache';
/** 주소 → 크기 */
const files = new Map<string, number>();
const folders = new Set<string>();
/** 시험이 바꾸는 것: 쓰기를 멈춰 둘 약속, 저장 공간 부족, 일부만 써짐, 지우기 실패, 경로를 만들지 못함 */
let disk: { hold?: Promise<void>; full?: boolean; short?: boolean; stuck?: boolean; noPath?: boolean } = {};

class FakePath {
  uri: string;
  constructor(...parts: (string | FakePath)[]) {
    if (disk.noPath) throw new Error('경로 실패');
    this.uri = parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
  }
}
class FakeFile extends FakePath {
  get exists() {
    return files.has(this.uri);
  }
  get size() {
    return files.get(this.uri) ?? 0;
  }
  async write(bytes: Uint8Array) {
    files.set(this.uri, 0);
    await disk.hold;
    if (disk.full) throw new Error(`ENOSPC ${this.uri}`);
    files.set(this.uri, disk.short ? bytes.byteLength - 1 : bytes.byteLength);
  }
  delete() {
    if (disk.stuck || !files.delete(this.uri)) throw new Error(`삭제 실패 ${this.uri}`);
  }
}
class FakeDirectory extends FakePath {
  get exists() {
    return folders.has(this.uri);
  }
  /** 실제와 같이 이미 있는 폴더는 idempotent 가 아니면 오류 */
  create(options?: { idempotent?: boolean }) {
    if (this.exists && !options?.idempotent) throw new Error(`이미 있음 ${this.uri}`);
    folders.add(this.uri);
  }
  delete() {
    if (disk.stuck || !folders.delete(this.uri)) throw new Error(`삭제 실패 ${this.uri}`);
    for (const uri of [...files.keys()]) if (uri.startsWith(`${this.uri}/`)) files.delete(uri);
  }
}

fakePackage('expo-file-system', { File: FakeFile, Directory: FakeDirectory, Paths: { cache: new FakePath(CACHE) } });
let builtIn = true;
/** 패키지가 안드로이드에 등록하는 부품 이름(RNPdfRendererView)일 때만 있다고 답한다 */
fakePackage('react-native', { UIManager: { hasViewManagerConfig: (name: string) => builtIn && name === 'RNPdfRendererView' } });

const VIEW = { path: 'ui/PdfView.android', name: 'PdfView' };
const g = globalThis as { __DEV__?: boolean };
const temp = real<{ installPdfTempFiles: () => void; writePdfTemp: (bytes: Uint8Array) => Promise<string>; removePdfTemp: (uri: string) => void; clearPdfTemps: () => void }>('lib/pdfTempFile.android');
const { missingPdfPart } = real<typeof PdfFile>('lib/pdfFile');
const { saveTokens, clearTokens } = real<typeof Session>('lib/session');

/** 그리는 부품에 넘긴 값 */
const drawn: Record<string, unknown>[] = [];
fakePackage('react-native-pdf-renderer', {
  default: (props: Record<string, unknown>) => {
    drawn.push(props);
    return null;
  },
});

const pdf = (size = 5) => new Uint8Array(size).fill(37);
let errors = 0;
const open = (bytes = pdf()) => openScreen(VIEW, { bytes, label: '차용증 PDF', onError: () => void (errors += 1) }, new query.QueryClient(), 'android');
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

test.beforeEach(() => {
  files.clear();
  folders.clear();
  drawn.length = 0;
  errors = 0;
  disk = {};
  builtIn = true;
});
test.afterEach(async () => {
  await closeScreens();
  g.__DEV__ = false;
});

test('앱 전용 캐시의 파일을 그리고, 화면을 닫으면 지운다. 파일 이름은 번호뿐', async () => {
  const screen = await open(pdf(3_000_000));
  assert.ok(await screen.until(() => drawn.length > 0));
  const { source, maxZoom, maxPageResolution } = drawn.at(-1) as { source: string; maxZoom: number; maxPageResolution: number };
  assert.match(source, /^file:\/\/\/data\/user\/0\/app\/cache\/pdf-view\/view-\d+\.pdf$/);
  assert.equal(files.get(source), 3_000_000);
  // 한 쪽 그림이 안드로이드가 그릴 수 있는 크기(100MB)를 넉넉히 밑돈다
  assert.ok(maxPageResolution > 0 && maxPageResolution ** 2 * 4 < 20_000_000);
  assert.ok(maxZoom > 1 && maxZoom <= 5);
  assert.equal(screen.parts('View')[0].accessibilityLabel, '차용증 PDF');
  await screen.close();
  assert.equal(files.size, 0);
});

test('쓰는 사이 화면을 닫으면 늦게 써진 파일도 지우고, 쓰기에 실패해도 알리지 않는다', async () => {
  for (const full of [false, true]) {
    let release = () => undefined as void;
    disk = { full, hold: new Promise((resolve) => (release = resolve)) };
    const screen = await open();
    assert.equal(files.size, 1);
    await screen.close();
    release();
    await settle();
    assert.equal(files.size, 0);
    assert.deepEqual([drawn.length, errors], [0, 0]);
  }
});

test('저장 공간이 없거나 일부만 써지면 그리지 않고 onError 한 번, 남은 파일은 지운다', async () => {
  for (const bad of [{ full: true }, { short: true }]) {
    disk = bad;
    errors = 0;
    const screen = await open();
    assert.ok(await screen.until(() => errors > 0));
    assert.deepEqual([errors, drawn.length, files.size], [1, 0, 0]);
    await screen.close();
  }
  // 오류 글에 파일 주소가 없다
  disk = { full: true };
  await assert.rejects(temp.writePdfTemp(pdf()), (error: Error) => !error.message.includes('file:'));
});

test('깨진 PDF 는 onError 로 알리고, 화면을 닫으면 그 파일도 지운다', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => drawn.length > 0));
  await screen.run(() => (drawn.at(-1)?.onError as (event: unknown) => void)({ reason: 'invalid' }));
  assert.equal(errors, 1);
  await screen.close();
  assert.equal(files.size, 0);
});

test('앱을 켤 때 남은 파일을 지우고, 로그인과 로그아웃 때마다 지운다. 쓰던 것도 버린다', async () => {
  const folder = `${CACHE}/pdf-view`;
  const leave = () => (folders.add(folder), files.set(`${folder}/view-900.pdf`, 9));
  leave();
  temp.installPdfTempFiles();
  assert.equal(files.size, 0);

  leave();
  await saveTokens({ accessToken: 'a', accessTokenExpiresAt: '', refreshToken: 'r', refreshTokenExpiresAt: '' }, 'ACTIVE');
  assert.equal(files.size, 0);

  let release = () => undefined as void;
  disk.hold = new Promise((resolve) => (release = resolve));
  const writing = temp.writePdfTemp(pdf());
  await clearTokens();
  release();
  await assert.rejects(writing);
  assert.equal(files.size, 0);

  // 지우지 못하거나 경로를 만들지 못해도 앱 시작과 로그인, 로그아웃을 막지 않는다
  for (const bad of [{ stuck: true }, { noPath: true }]) {
    disk = bad;
    leave();
    temp.clearPdfTemps();
    temp.removePdfTemp(`${folder}/view-900.pdf`);
    await saveTokens({ accessToken: 'a', accessTokenExpiresAt: '', refreshToken: 'r', refreshTokenExpiresAt: '' }, 'ACTIVE');
    await clearTokens();
  }
});

test('PDF 를 닫고 다시 열어도 그린다(폴더가 이미 있음)', async () => {
  for (const times of [1, 2]) {
    const screen = await open();
    assert.ok(await screen.until(() => drawn.length > 0 || errors > 0));
    assert.equal(errors, 0, `${times}번째`);
    await screen.close();
    drawn.length = 0;
  }
});

test('앱 뿌리가 시작할 때 임시 파일 지우기를 켠다', () => {
  const layout = readFileSync(new URL('../../app/_layout.tsx', import.meta.url), 'utf8');
  assert.match(layout, /^installPdfTempFiles\(\);$/m);
});

test('그리는 부품이 없는 앱(Expo Go, 옛 개발 빌드)은 파일을 쓰지 않고 onError', async (t) => {
  g.__DEV__ = true;
  builtIn = false;
  const warn = t.mock.method(console, 'warn', () => undefined);
  const screen = await open();
  assert.ok(await screen.until(() => errors === 1));
  assert.deepEqual([files.size, drawn.length, warn.mock.callCount()], [0, 0, 1]);
  await screen.close();

  // 부품이 있는 개발 빌드는 그대로 그린다(찾는 이름이 틀리면 여기서 걸린다)
  builtIn = true;
  const built = await open();
  assert.ok(await built.until(() => drawn.length > 0 || errors > 1));
  assert.deepEqual([errors, warn.mock.callCount()], [1, 1]);
});

test('그리는 부품이 없다고 보는 것은 안드로이드 앱의 개발 모드뿐. iOS 와 배포용은 부품 없음으로 답해도 아니다', async (t) => {
  t.mock.method(console, 'warn', () => undefined);
  builtIn = false;
  const cases = [
    { platform: 'android', dev: true, missing: true },
    { platform: 'ios', dev: true, missing: false },
    { platform: 'android', dev: false, missing: false },
  ] as const;
  for (const { platform, dev, missing } of cases) {
    g.__DEV__ = dev;
    // Platform.OS 는 화면을 열 때 준 값이 된다
    const screen = await openScreen(VIEW, { bytes: pdf(), label: '차용증 PDF', onError: () => undefined }, new query.QueryClient(), platform);
    assert.equal(missingPdfPart(), missing, `${platform}, 개발 모드 ${dev}`);
    await screen.close();
  }
});
