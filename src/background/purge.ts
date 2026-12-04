/**
 * 삭제 루틴 (F-03, F-06, 쿠키·사이트 데이터 미루기)
 * 1단계의 삭제 방식은 그대로 두고, 지울 항목 선택과 미루기만 더했다.
 */
import type { DeleteOptions, PendingEntry } from '../shared/types';
import { isWebUrl, siteOf } from '../shared/url';
import { API_TIMEOUT_MS, getAllByPrefix, getPending, LOG, PENDING_PREFIX, pendingKey, withTimeout } from './store';

// 정책서: 캐시, 로컬 저장소, IndexedDB, 서비스 워커 (사이트 단위)
const CACHE_TYPES: chrome.browsingData.DataTypeSet = {
  cache: true,
  cacheStorage: true,
  localStorage: true,
  indexedDB: true,
  serviceWorkers: true,
  fileSystems: true,
};

export interface PurgeResult {
  /** 삭제에 실패해 다음에 다시 시도할 주소 */
  failed: string[];
  /** 지운 대상 사이트(알림용) */
  sites: string[];
  /** 같은 사이트 탭이 열려 있어 쿠키·사이트 데이터 삭제를 미룬 사이트 */
  deferredSites: string[];
}

/** 쿠키·사이트 데이터 삭제. 쿠키는 크롬 사양상 사이트 전체(example.com 등)에 대해 지워진다. */
async function removeSiteData(origins: string[], cookies: boolean, cache: boolean): Promise<void> {
  if (origins.length === 0 || (!cookies && !cache)) return;
  const types: chrome.browsingData.DataTypeSet = { ...(cache ? CACHE_TYPES : {}), ...(cookies ? { cookies: true } : {}) };
  const [first, ...rest] = origins; // 타입상 최소 1개 필요
  await withTimeout(
    chrome.browsingData.remove({ since: 0, origins: [first, ...rest] }, types),
    API_TIMEOUT_MS,
    'browsingData.remove',
  );
}

/** 지금 열려 있는 탭들의 사이트 (excludeTabId 탭은 제외) */
async function openSites(excludeTabId?: number): Promise<Set<string>> {
  const tabs = await chrome.tabs.query({});
  const sites = new Set<string>();
  for (const t of tabs) {
    if (t.id === excludeTabId) continue;
    const url = t.url || t.pendingUrl;
    if (isWebUrl(url)) sites.add(siteOf(url));
  }
  return sites;
}

export async function purge(
  urls: string[],
  opts: DeleteOptions,
  ctx: { deferWhileOpen: boolean; excludeTabId?: number },
): Promise<PurgeResult> {
  const targets = [...new Set(urls.filter(isWebUrl))];
  const result: PurgeResult = { failed: [], sites: [], deferredSites: [] };
  if (targets.length === 0) return result;

  const failed = new Set<string>();
  result.sites = [...new Set(targets.map(siteOf))];

  // 1) 방문 기록: 주소마다 삭제. #해시가 붙은 주소는 해시를 뗀 주소도 지운다.
  //    크롬 동기화가 켜져 있으면 삭제도 다른 기기로 동기화된다.
  if (opts.history) {
    await Promise.all(
      targets.map(async (url) => {
        const variants = new Set([url]);
        const hashAt = url.indexOf('#');
        if (hashAt !== -1) variants.add(url.slice(0, hashAt));
        try {
          for (const v of variants) {
            await withTimeout(chrome.history.deleteUrl({ url: v }), API_TIMEOUT_MS, 'history.deleteUrl');
          }
        } catch (err) {
          console.warn('[Close & Forget] 방문 기록 삭제 실패', err);
          failed.add(url);
        }
      }),
    );
  }

  // 2) 쿠키·캐시·사이트 저장소: 방문한 사이트(출처) 단위로 삭제.
  if (opts.cookies || opts.cache) {
    // 사이트별로 출처와 주소를 묶는다.
    const bySite = new Map<string, { origins: Set<string>; urls: string[] }>();
    for (const url of targets) {
      const site = siteOf(url);
      const group = bySite.get(site) ?? { origins: new Set(), urls: [] };
      group.origins.add(new URL(url).origin);
      group.urls.push(url);
      bySite.set(site, group);
    }

    const stillOpen = ctx.deferWhileOpen ? await openSites(ctx.excludeTabId) : new Set<string>();
    const nowOrigins: string[] = [];
    const nowUrls: string[] = [];

    for (const [site, group] of bySite) {
      if (stillOpen.has(site)) {
        // 같은 사이트가 다른 탭에 열려 있음 → 마지막 탭이 닫힐 때 지운다.
        await addPending(site, [...group.origins], opts);
        result.deferredSites.push(site);
      } else {
        nowOrigins.push(...group.origins);
        nowUrls.push(...group.urls);
      }
    }

    try {
      await removeSiteData(nowOrigins, opts.cookies, opts.cache);
    } catch (err) {
      console.warn('[Close & Forget] 사이트 데이터 삭제 실패', err);
      nowUrls.forEach((u) => failed.add(u));
    }
  }

  result.failed = [...failed];
  return result;
}

/* ------------------------------------------------------------------ */
/* 미뤄 둔 삭제                                                         */
/* ------------------------------------------------------------------ */

async function addPending(site: string, origins: string[], opts: DeleteOptions): Promise<void> {
  const prev = await getPending(site);
  const next: PendingEntry = {
    origins: [...new Set([...(prev?.origins ?? []), ...origins])],
    cookies: Boolean(prev?.cookies) || opts.cookies,
    cache: Boolean(prev?.cache) || opts.cache,
  };
  await chrome.storage.local.set({ [pendingKey(site)]: next });
  LOG('삭제 미룸', site);
}

/**
 * 미뤄 둔 삭제를 처리한다.
 *  'check': 그 사이트를 연 탭이 하나도 없으면 지운다.
 *  'all'  : 크롬 재시작 등으로 무조건 지운다(F-05).
 * @returns 지운 사이트 목록
 */
export async function flushPending(mode: 'check' | 'all'): Promise<string[]> {
  const entries = await getAllByPrefix<PendingEntry>(PENDING_PREFIX);
  if (entries.length === 0) return [];

  const open = mode === 'check' ? await openSites() : new Set<string>();
  const cleared: string[] = [];

  for (const [key, entry] of entries) {
    const site = key.slice(PENDING_PREFIX.length);
    if (open.has(site)) continue;
    try {
      await removeSiteData(entry.origins ?? [], Boolean(entry.cookies), Boolean(entry.cache));
      await chrome.storage.local.remove(key);
      cleared.push(site);
      LOG('미뤄 둔 삭제 완료', site);
    } catch (err) {
      console.warn('[Close & Forget] 미뤄 둔 삭제 실패(다음에 재시도)', site, err);
    }
  }
  return cleared;
}
