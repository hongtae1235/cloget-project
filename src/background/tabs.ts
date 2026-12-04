/**
 * 탭 단위 동작: ON/OFF(F-01), 주소 수집(F-02), 닫을 때 삭제(F-03),
 * 지울 항목(F-06), 새 탭 상속(F-07)
 */
import { ALL_ON, defaultOptions, getSettings } from '../shared/settings';
import type { DeleteOptions, PopupState, TabEntry } from '../shared/types';
import { hostOf, isNewTabUrl, isWebUrl, pageKind } from '../shared/url';
import { applyBadge } from './badge';
import { notifyDeferredCleared, notifyPurged, type PurgeReason } from './notify';
import { flushPending, purge, type PurgeResult } from './purge';
import { getEntry, getSid, isActiveEntry, LOG, setEntry, setNotice, tabKey } from './store';

/**
 * 목록 하나를 처리한다. 성공하면 키를 지우고, 실패한 주소만 남긴다(다음에 재시도).
 * @param ctx.excludeTabId  "같은 사이트가 열려 있는지" 볼 때 제외할 탭(OFF로 끄는 자기 자신 등)
 * @param ctx.forceNow      미루기 설정과 상관없이 바로 지운다(크롬 재시작 복구)
 * @param ctx.notify        false면 알림을 띄우지 않는다(실패한 삭제의 재시도 등). 기본 true
 */
export async function purgeEntry(
  key: string,
  entry: TabEntry,
  ctx: { reason: PurgeReason; excludeTabId?: number; forceNow?: boolean; notify?: boolean },
): Promise<PurgeResult> {
  const settings = await getSettings();
  const opts = entry.opts ?? ALL_ON;
  LOG('삭제 시작', key, (entry.urls ?? []).length, '개 주소', opts);

  const result = await purge(entry.urls ?? [], opts, {
    deferWhileOpen: settings.deferWhileOpen && !ctx.forceNow,
    excludeTabId: ctx.excludeTabId,
  });

  LOG('삭제 끝', key, result.failed.length ? `실패 ${result.failed.length}개(다음에 재시도)` : '성공');
  if (result.failed.length === 0) {
    await chrome.storage.local.remove(key);
  } else {
    await chrome.storage.local.set({ [key]: { ...entry, urls: result.failed, closed: true } });
  }

  // 재시도(이미 한 번 실패해서 closed로 남은 목록)는 알리지 않는다. 반복 알림 방지.
  const shouldNotify = ctx.notify !== false && !entry.closed;
  if (settings.notifyOnDelete && shouldNotify) notifyPurged(result, opts, ctx.reason);
  return result;
}

/** 미뤄 둔 삭제를 확인하고, 지웠으면 알린다(지운 항목은 목록에서 빠지므로 반복되지 않는다). */
export async function checkPending(mode: 'check' | 'all'): Promise<void> {
  const cleared = await flushPending(mode);
  if (cleared.length > 0 && (await getSettings()).notifyOnDelete) {
    notifyDeferredCleared(cleared);
  }
}

/* ------------------------------------------------------------------ */
/* 팝업에서 쓰는 상태 조회·변경                                          */
/* ------------------------------------------------------------------ */

export async function getState(tabId: number): Promise<PopupState> {
  const tab = await chrome.tabs.get(tabId);
  const settings = await getSettings();
  const entry = await getEntry(tabId);
  const active = await isActiveEntry(entry);
  return {
    tabId,
    kind: pageKind(tab.url),
    host: hostOf(tab.url),
    active,
    opts: active ? (entry?.opts ?? ALL_ON) : defaultOptions(settings),
    deferWhileOpen: settings.deferWhileOpen,
  };
}

/** F-01 탭별 ON/OFF (1단계 toggleTab과 같은 규칙) */
export async function setActive(tabId: number, wantActive: boolean, opts: DeleteOptions): Promise<PopupState> {
  const tab = await chrome.tabs.get(tabId);
  // chrome:// 등 내부 페이지에서는 오류 없이 무시 (T-09). 단, 새 탭 화면은 미리 켤 수 있다.
  if (pageKind(tab.url) === 'unsupported') return getState(tabId);

  const key = tabKey(tabId);
  const entry = await getEntry(tabId);
  const isActive = await isActiveEntry(entry);

  if (wantActive && !isActive) {
    LOG('ON', tabId, tab.url);
    // 같은 키에 이전 실행의 잔여 목록이 있으면 덮어쓰기 전에 먼저 지운다.
    if (entry) await purgeEntry(key, entry, { reason: 'recovery', notify: false });
    await setEntry(tabId, { sid: await getSid(), urls: isWebUrl(tab.url) ? [tab.url] : [], opts });
    await setNotice(tabId, false);
  } else if (!wantActive && isActive && entry) {
    // ON → OFF: ON 동안 모은 주소를 그 자리에서 지우고 끈다 (1단계에서 바꾼 정책)
    LOG('OFF — 지금까지의 기록 삭제', tabId);
    await purgeEntry(key, entry, { reason: 'off', excludeTabId: tabId });
  }

  await applyBadge(tabId);
  return getState(tabId);
}

/** F-06 이 탭에서 지울 항목 변경 */
export async function setOpts(tabId: number, opts: DeleteOptions): Promise<PopupState> {
  const entry = await getEntry(tabId);
  if (entry && (await isActiveEntry(entry))) {
    await setEntry(tabId, { ...entry, opts });
  }
  return getState(tabId);
}

/* ------------------------------------------------------------------ */
/* 탭 이벤트                                                            */
/* ------------------------------------------------------------------ */

/** F-02 방문 주소 수집 */
export async function addUrls(tabId: number, urls: Array<string | undefined>): Promise<void> {
  const webUrls = urls.filter(isWebUrl);
  if (webUrls.length === 0) return;

  const entry = await getEntry(tabId);
  if (!entry || !(await isActiveEntry(entry))) return;

  let changed = false;
  for (const url of webUrls) {
    if (!entry.urls.includes(url)) {
      entry.urls.push(url);
      changed = true;
    }
  }
  if (changed) await setEntry(tabId, entry);
}

/** 크롬이 탭을 내부적으로 교체하면(프리렌더 등) 목록을 새 탭 ID로 옮긴다. */
export async function moveEntry(addedTabId: number, removedTabId: number): Promise<void> {
  const entry = await getEntry(removedTabId);
  if (!entry) return;
  await setEntry(addedTabId, entry);
  await chrome.storage.local.remove(tabKey(removedTabId));
  await applyBadge(addedTabId);
}

/** F-07 ON 탭에서 열린 새 탭·새 창 */
export async function onTabCreated(tab: chrome.tabs.Tab): Promise<void> {
  if (tab.openerTabId === undefined || tab.id === undefined) return;
  const opener = await getEntry(tab.openerTabId);
  if (!opener || !(await isActiveEntry(opener))) return;

  // 설정·방문 기록 같은 크롬 내부 페이지는 대상이 아니다.
  const firstUrl = tab.pendingUrl || tab.url || '';
  if (firstUrl && firstUrl !== 'about:blank' && !isWebUrl(firstUrl) && !isNewTabUrl(firstUrl)) return;

  const settings = await getSettings();
  if (settings.inheritNewTab) {
    // 만들어지는 순간 ON → 첫 페이지와 리다이렉트 중간 주소까지 모은다. 지울 항목도 물려받는다.
    await setEntry(tab.id, {
      sid: await getSid(),
      urls: isWebUrl(firstUrl) ? [firstUrl] : [],
      opts: opener.opts ?? ALL_ON,
    });
    LOG('새 탭 ON 상속', tab.openerTabId, '→', tab.id);
  } else if (isWebUrl(firstUrl) || firstUrl === '' || firstUrl === 'about:blank') {
    // 1단계 방식: OFF 유지 + 안내 배지
    await setNotice(tab.id, true);
  }
  await applyBadge(tab.id);
}

/** F-03 닫을 때 삭제 */
export async function onTabClosed(tabId: number): Promise<void> {
  await setNotice(tabId, false);
  const entry = await getEntry(tabId);
  if (entry) {
    // 현재 실행의 ON 탭이든 잔여 목록이든, 탭이 닫혔으면 지운다.
    await purgeEntry(tabKey(tabId), entry, { reason: 'close', excludeTabId: tabId });
  }
  // 이 탭이 어떤 사이트의 마지막 탭이었다면 미뤄 둔 삭제를 처리한다.
  await checkPending('check');
}
