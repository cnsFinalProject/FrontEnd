// 끝난 약속 주소(DoneRoute, F9c F9e) 시험 넷이 같이 쓰는 준비 코드(테스트 전용, 앱이 불러오지 않음). 주인 탁유진(13번)
// DoneRoute.test.ts, doneWaiting.test.ts, donePreviewReread.test.ts, doneReread.test.ts 가 쓴다. 파일마다 test.afterEach(cleanUp) 을 부른다.
// 갚기 목업을 완납으로 만드는 payYunaOff 는 끝난 약속 목록 시험(F9dClosedList.test.ts)도 쓴다.

import type * as ClosedStory from '../../../../api/mock/fixtures/closedStory.ts';
import type { mockCall as MockCall } from '../../../../api/mock/index.ts';
import type * as DevState from '../../../../store/devState.ts';
import type { Contract, DocumentItem, InstallmentList } from '../../../../types/index.ts';
import { closeScreens, openScreen, query, real } from '../../../connect/shared/testing/renderScreen.ts';

export const closedStory = real<typeof ClosedStory>('api/mock/fixtures/closedStory');
export const { setClosedScenario, DOCS_MAKING_MS } = closedStory;
export const { useToastStore } = real<{ useToastStore: { getState: () => { current: { message: string } | null; hide: (id: number) => void } } }>('ui/toast');

export const { useDevState } = real<typeof DevState>('store/devState');
export const { contractKeys, getContract, getInstallments } = real<{
  contractKeys: { detail: (id: number) => readonly unknown[]; installments: (id: number) => readonly unknown[] };
  getContract: (id: number) => Promise<Contract>;
  getInstallments: (id: number) => Promise<InstallmentList>;
}>('api/contract');
export const { closedDocumentKeys, documentKeys, getContractDocuments, getSignedDocument } = real<{
  closedDocumentKeys: { payoff: (id: number) => readonly unknown[]; certificate: (id: number) => readonly unknown[] };
  documentKeys: { list: (id: number) => readonly unknown[] };
  getContractDocuments: (id: number) => Promise<{ items: DocumentItem[] }>;
  getSignedDocument: (id: number, version: number) => Promise<{ contractNo: string; url: string | null }>;
}>('api/document');
export const { apiError } = real<{ apiError: (code: string, message: string, status: number) => unknown }>('api/client');

/** 문서 목록(API-DOC-02 목업)을 읽은 횟수를 센다. 되돌리는 함수를 준다 */
export function countDocumentReads(): { count: () => number; restore: () => void } {
  const original = closedStory.closedStoryDocuments;
  let reads = 0;
  (closedStory as { closedStoryDocuments: typeof original }).closedStoryDocuments = (...args: Parameters<typeof original>) => {
    reads += 1;
    return original(...args);
  };
  return { count: () => reads, restore: () => ((closedStory as { closedStoryDocuments: typeof original }).closedStoryDocuments = original) };
}

type Story = typeof ClosedStory;
/** 목업 함수 하나를 바꿔 끼운다(테스트가 끝나면 되돌림). 서버가 늦게, 다르게 주는 모습을 흉내 낸다 */
const originals = new Map<string, unknown>();
export function patch<K extends keyof Story>(name: K, make: (original: Story[K]) => Story[K]) {
  const story = closedStory as unknown as Record<string, unknown>;
  if (!originals.has(name)) originals.set(name, story[name]);
  story[name] = make(originals.get(name) as Story[K]);
}

const mockApi = real<{ mockCall: typeof MockCall }>('api/mock');
const plainMockCall = mockApi.mockCall;

/**
 * 이 목업 함수로 만든 답(성공, 실패 모두)을 시험이 풀어 줄 때까지 잡아 둔다. 답이 오는 차례를 시간이 아니라 시험이 정한다.
 * patch 로 바꾼 뒤에 부른다. waiting: 잡혀 있는 답의 수. release: 가장 먼저 잡힌 답을 푼다. 시험이 끝나면 restorePatches 가 되돌린다
 */
export function holdAnswers<K extends keyof Story>(name: K) {
  const held: (() => void)[] = [];
  let hit = false;
  const story = closedStory as unknown as Record<string, (...args: unknown[]) => unknown>;
  const make = story[name];
  if (!originals.has(name)) originals.set(name, make);
  story[name] = (...args) => {
    hit = true;
    return make(...args);
  };
  const call = mockApi.mockCall; // 두 답을 함께 잡을 수 있게 앞의 것 위에 얹는다
  mockApi.mockCall = async (resolve, options) => {
    let hold = false;
    try {
      return await call((flags) => {
        hit = false;
        try {
          return resolve(flags);
        } finally {
          hold = hit;
        }
      }, options);
    } finally {
      if (hold) await new Promise<void>((done) => held.push(done));
    }
  };
  return { waiting: () => held.length, release: () => held.shift()?.() };
}

export function restorePatches() {
  mockApi.mockCall = plainMockCall;
  for (const [name, original] of originals) (closedStory as unknown as Record<string, unknown>)[name] = original;
  originals.clear();
}

export const ROUTE = { path: 'features/done/shared/DoneRoute', name: 'DoneRoute' };
export const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
export type Screen = Awaited<ReturnType<typeof openScreen>>;
export const failedTiles = (screen: Screen) => screen.parts('Text').filter((part) => part.children === '문서를 불러오지 못했어요').length;
export const retryButtons = (screen: Screen) => screen.parts('Pressable').filter((part) => part.accessibilityLabel === '다시 불러오기') as { onPress: () => void }[];
export type SheetProps = { title: string; body: string; primary: { label: string; onPress: () => void }; secondary?: { label: string } };
export type Header = { index?: number; total?: number; title: string };
export const sheetTitle = (screen: Screen) => (screen.sheet() as SheetProps | undefined)?.title;
export const headers = (screen: Screen) => screen.parts('StepCard').map((part) => (part.header as Header | undefined)?.title);
export const badge = (screen: Screen, label: string, index = 0) => screen.parts('Badge').filter((part) => part.label === label)[index] as { onPress?: () => void } | undefined;
export const pressBadge = (screen: Screen, label: string, index = 0) => screen.run(() => badge(screen, label, index)?.onPress?.());
export type PdfProps = { accessibilityLabel?: string; accessibilityState?: { disabled?: boolean; busy?: boolean }; onPress: () => void; style: unknown };

/** 흰 PDF 버튼(parts/ClosedParts PdfButton, 공통 Button 이 아니라 Pressable) */
export const pdf = (screen: Screen, label: string) => screen.parts('Pressable').find((part) => part.accessibilityLabel === label) as PdfProps | undefined;

export const canPressPdf = (screen: Screen, label: string) => {
  const found = pdf(screen, label);
  return Boolean(found) && !found?.accessibilityState?.disabled;
};

export const pressPdf = (screen: Screen, label: string) => screen.run(() => pdf(screen, label)!.onPress());

/** 이 약속의 「상환 중」 상세를 새것인 캐시로 들고 있는 저장소(다른 기기에서 다 갚은 뒤 30초 안에 연 모습) */
export async function clientWithRepaying(contractId: number) {
  const client = newClient();
  client.setQueryData(contractKeys.detail(contractId), { ...(await getContract(contractId)), status: 'REPAYING', closedAt: null });
  return client;
}

/** 웹 새 창을 흉내 내 연 주소와, 누를 때 준비한 창(닫혔는지)을 모은다 */
export async function withTabs(run: (opened: string[], tabs: { closed: boolean }[]) => Promise<void>): Promise<void> {
  const g = globalThis as { open?: unknown };
  const saved = g.open;
  const opened: string[] = [];
  const tabs: { closed: boolean }[] = [];
  g.open = () => {
    const tab = { closed: false, opener: {} as unknown, close: () => (tab.closed = true), location: { set href(url: string) { opened.push(url); } } };
    tabs.push(tab);
    return tab;
  };
  try {
    await run(opened, tabs);
  } finally {
    g.open = saved;
  }
}

const repayMock = real<{
  resetRepayMock: () => void;
  mockRepay: (flags: unknown, installmentId: number, body: unknown, key: string, baseList: () => null, now: number) => unknown;
}>('api/mock/fixtures/repayStory');
const pinMock = real<{ MOCK_PIN: string; resetPinMock: () => void; mockApprovePin: (flags: unknown, body: unknown, now: number) => { approvalToken: string } }>('api/mock/fixtures/pin');

/** 갚기 목업 1050(정유나, 한 번에 5만원)을 앱으로 10초 전에 갚아 완납까지 끝난 모습으로 만든다. 시험이 끝나면 resetYunaRepay 로 되돌린다 */
export function payYunaOff(): void {
  const past = Date.now() - 10_000;
  const { approvalToken } = pinMock.mockApprovePin(useDevState.getState(), { pin: pinMock.MOCK_PIN, purpose: 'REPAY', targetId: 5501 }, past);
  repayMock.mockRepay(useDevState.getState(), 5501, { approvalToken, amount: 50_000 }, 'c4a8d9e7-8888-4999-a000-111122223333', () => null, past);
}

export function resetYunaRepay(): void {
  repayMock.resetRepayMock();
  pinMock.resetPinMock();
}

/** 시험마다 화면을 닫고 목업, 스위치, 바꿔 끼운 함수, 인터넷 상태를 되돌린다 */
export async function cleanUp(): Promise<void> {
  await closeScreens();
  setClosedScenario('normal');
  useDevState.getState().reset();
  restorePatches();
  query.onlineManager.setOnline(true);
}
