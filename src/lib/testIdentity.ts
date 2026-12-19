// 목업 모드 테스트 인증 창 열고 닫기, 주인 탁유진
// 목업 모드에 포트원 상점 ID 와 채널 키가 없거나, 휴대폰 브라우저로 가입하면 startIdentityVerification(identity.ts)이 포트원 창 대신 이 창을 연다(12.19 사용자 결정, PR #54 리뷰).
// 창 모양은 src/features/auth/parts/TestIdentityWindow.tsx, 창 자리는 app/(auth)/_layout.tsx 에 하나 둔다.
// 포트원 창처럼 「여는 쪽은 결과를 기다리는 프로미스」로 쓴다: 「인증 완료」면 true, 「취소」나 창 자리가 사라지면 false.
// 창 자리가 없는 화면에서 부르면 열 수 없다(null). 기다림이 끝나지 않아 버튼이 잠긴 채 남지 않게 한다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

type Listener = () => void;

/** 열린 창 번호. 0 이면 닫힘. 열 때마다 새 번호라 창 안 입력칸이 새로 시작한다 */
let openId = 0;
let lastId = 0;
let hosts = 0;
let pending: ((passed: boolean) => void) | null = null;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

/** 창 자리가 지금 열린 창 번호를 읽는다(useSyncExternalStore) */
export function subscribeTestIdentity(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTestIdentityOpenId(): number {
  return openId;
}

/** 창을 연다. 「인증 완료」면 true, 「취소」면 false. 창 자리가 없으면 null(열 수 없음) */
export function openTestIdentityWindow(): Promise<boolean> | null {
  if (hosts === 0) return null;
  // 앞서 열린 창이 있으면 취소로 끝내고 새로 연다(기다림이 둘 남지 않게)
  const previous = pending;
  pending = null;
  previous?.(false);
  lastId += 1;
  openId = lastId;
  const result = new Promise<boolean>((resolve) => {
    pending = resolve;
  });
  emit();
  return result;
}

/** 창을 닫고 기다리던 쪽에 결과를 준다 */
export function closeTestIdentityWindow(passed: boolean): void {
  const resolve = pending;
  pending = null;
  if (openId !== 0) {
    openId = 0;
    emit();
  }
  resolve?.(passed);
}

/** 창 자리가 생길 때 부르고, 돌려받은 함수는 자리가 사라질 때 부른다. 마지막 자리가 사라지면 열린 창은 취소로 끝낸다 */
export function registerTestIdentityHost(): () => void {
  hosts += 1;
  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    hosts -= 1;
    if (hosts === 0) closeTestIdentityWindow(false);
  };
}
