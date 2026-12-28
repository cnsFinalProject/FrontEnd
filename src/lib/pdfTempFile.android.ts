// 안드로이드 PDF 보기(src/ui/PdfView.android.tsx)가 그릴 파일, 주인 진성민
// 안드로이드 PDF 그리기(PdfRenderer)는 파일만 받아서, 받은 바이트를 앱 전용 캐시 폴더(cacheDir/pdf-view)에 잠깐 쓴다. 다른 앱은 이 폴더를 읽지 못한다.
// 지우는 때: 화면을 닫을 때, 로그인이나 로그아웃으로 세션이 바뀔 때, 앱을 다시 켤 때(갑자기 꺼져 남은 것).
// 파일 이름은 차례 번호뿐이다(문서번호, 이름, 계약 번호를 넣지 않음). 파일 주소는 다른 앱에 넘기거나 로그에 남기지 않는다.

import { Directory, File, Paths } from 'expo-file-system';

import { onSessionChange } from '@/lib/session';

const FOLDER = 'pdf-view';

let made = 0;
/** 모두 지운 횟수. 쓰는 사이 지웠으면 늦게 끝난 파일도 쓰지 않는다 */
let cleared = 0;
let installed = false;

const folder = () => new Directory(Paths.cache, FOLDER);

/**
 * 있으면 지운다. 못 지워도 화면은 그대로 두고, 앱을 다시 켤 때 폴더째 다시 지운다.
 * 경로를 만드는 것(find)까지 여기서 해, 실패해도 앱 시작과 로그인, 로그아웃을 막지 않는다
 */
function remove(find: () => File | Directory): void {
  try {
    const target = find();
    if (target.exists) target.delete();
  } catch {
    // 오류 글에 파일 주소가 실려 로그로 남기지 않는다
  }
}

/** 바이트를 임시 파일로 쓰고 file:// 주소를 준다. 다 쓰지 못했거나 그사이 모두 지웠으면 남은 것을 지우고 던진다 */
export async function writePdfTemp(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const round = cleared;
  made += 1;
  const name = `view-${made}.pdf`;
  try {
    const dir = folder();
    dir.create({ intermediates: true, idempotent: true });
    const file = new File(dir, name);
    await file.write(bytes);
    if (round === cleared && file.size === bytes.byteLength) return file.uri;
  } catch {
    // 저장 공간 부족 등. 아래에서 지우고 던진다
  }
  remove(() => new File(folder(), name));
  throw new Error('PDF_TEMP_FAILED');
}

/** writePdfTemp 가 준 파일 하나를 지운다 */
export function removePdfTemp(uri: string): void {
  remove(() => new File(uri));
}

/** 임시 PDF 를 모두 지운다 */
export function clearPdfTemps(): void {
  cleared += 1;
  remove(folder);
}

export function installPdfTempFiles(): void {
  if (installed) return;
  installed = true;
  clearPdfTemps();
  onSessionChange(clearPdfTemps);
}
