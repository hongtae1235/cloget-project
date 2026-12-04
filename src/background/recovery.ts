/**
 * F-05 비정상 종료 복구 (1단계와 같은 규칙 + 미뤄 둔 삭제 처리)
 *
 *  'startup'   크롬이 새로 켜짐(onStartup). 탭 ID가 모두 바뀌었으므로 남은 목록은
 *              전부 잔여 목록 → 모두 삭제. 미뤄 둔 삭제도 모두 실행.
 *  'installed' 확장 프로그램 설치·업데이트·새로고침(onInstalled). 탭 ID가 유지되므로
 *              열려 있는 ON 탭은 새 sid로 이어받고, 닫힌 탭의 목록만 삭제.
 *  'wake'      서비스 워커가 깨어남. 닫힌 탭의 목록과 삭제 실패 목록만 정리.
 */
import type { TabEntry } from '../shared/types';
import { isWebUrl } from '../shared/url';
import { applyBadge } from './badge';
import { getAllByPrefix, getSid, KEY_PREFIX, LOG } from './store';
import { checkPending, purgeEntry } from './tabs';

export type CleanupMode = 'startup' | 'installed' | 'wake';

export async function cleanupLeftovers(mode: CleanupMode): Promise<void> {
  const sid = await getSid();
  const entries = await getAllByPrefix<TabEntry>(KEY_PREFIX);

  for (const [key, entry] of entries) {
    const tabId = Number(key.slice(KEY_PREFIX.length));
    const safeEntry: TabEntry = entry ?? { sid: '', urls: [] };

    if (!entry || mode === 'startup' || entry.closed === true) {
      await purgeEntry(key, safeEntry, { reason: 'recovery', forceNow: mode === 'startup', notify: mode === 'startup' });
      continue;
    }

    let tab: chrome.tabs.Tab | null = null;
    try {
      tab = await chrome.tabs.get(tabId);
    } catch {
      tab = null;
    }
    if (!tab) {
      await purgeEntry(key, entry, { reason: 'recovery', notify: false });
      continue;
    }

    if (entry.sid !== sid) {
      if (mode !== 'installed') continue; // 판단 보류: onStartup/onInstalled에서 처리
      // 같은 탭인지 한 번 더 확인: 탭의 현재 주소가 목록에 있거나 웹 페이지가 아니면 같은 탭으로 본다.
      const sameTab = !isWebUrl(tab.url) || entry.urls.includes(tab.url);
      if (!sameTab) {
        await purgeEntry(key, entry, { reason: 'recovery', notify: false });
        continue;
      }
      await chrome.storage.local.set({ [key]: { ...entry, sid } });
      LOG('ON 상태 이어받음', tabId);
    }
    await applyBadge(tabId);
  }

  await checkPending(mode === 'startup' ? 'all' : 'check');
}
