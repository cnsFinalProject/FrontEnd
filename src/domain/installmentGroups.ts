// 회차 목록 칸 나누기 · 회차 label('2', '2-1', '2-2')로 부모 칸 아래 나뉜 회차를 모은다, 주인 진성민
// InstallmentList(회차마다 칸, 노랑 줄기)가 쓰기 전에 화면에서 부른다. 금액, 상태는 서버 값 그대로 두고 묶기만 한다.

import { compareInstallmentLabel } from './schedule.ts';

export type InstallmentGroup<T> = {
  /** 칸 맨 위 회차 */
  head: T;
  /** 같은 칸 안 나뉜 회차(줄기로 이어짐), label 순서 */
  children: T[];
};

/** 'a-b-c' 의 조상 label 들, 가까운 것부터: ['a-b', 'a'] */
function ancestors(label: string): string[] {
  const parts = label.split('-');
  const result: string[] = [];
  for (let i = parts.length - 1; i > 0; i -= 1) result.push(parts.slice(0, i).join('-'));
  return result;
}

/**
 * 목록에 조상이 있는 회차는 가장 위 조상 칸의 children 으로, 없는 회차는 새 칸으로.
 * 예: ['1', '2', '2-1', '2-2', '3'] → 칸 1, 칸 2(2-1, 2-2), 칸 3.
 * 부모가 목록에 없으면('2' 없이 '2-1', '2-2') 각자 칸이 된다.
 */
export function groupInstallments<T extends { label: string }>(items: readonly T[]): InstallmentGroup<T>[] {
  const sorted = [...items].sort((a, b) => compareInstallmentLabel(a.label, b.label));
  const labels = new Set(sorted.map((item) => item.label));
  const groups: InstallmentGroup<T>[] = [];
  const byHead = new Map<string, InstallmentGroup<T>>();
  for (const item of sorted) {
    const present = ancestors(item.label).filter((label) => labels.has(label));
    const top = present[present.length - 1];
    const group = top ? byHead.get(top) : undefined;
    if (group) {
      group.children.push(item);
    } else {
      const created = { head: item, children: [] };
      groups.push(created);
      byHead.set(item.label, created);
    }
  }
  return groups;
}
