// 실제로 돈 테스트 파일의 경로를 한 줄에 하나씩 쓴다. app-check 가 나눠 돌린 목록의 합을 전체와 비교할 때 쓴다.
import { relative } from 'node:path';

export default async function* ranFiles(source) {
  for await (const { type, data } of source) {
    // 파일마다 한 번 온다. file 이 없는 것은 전체 요약이다.
    if (type === 'test:summary' && data.file) yield `${relative(process.cwd(), data.file)}\n`;
  }
}
