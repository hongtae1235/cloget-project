/**
 * F-08 삭제 완료 알림
 *
 *  - 옆 사람에게 보일 수 있으므로 주소 전체가 아니라 사이트 이름만 보여 준다.
 *  - 짧은 시간(BATCH_MS) 안에 여러 번 지우면(창 전체 닫기, 새 탭 상속 탭 여러 개 등) 알림 하나로 합친다.
 *  - 항상 같은 알림 ID를 써서 새 알림이 이전 알림을 대체한다(알림 센터에 쌓이지 않음).
 *  - 실패한 삭제의 재시도에는 알림을 띄우지 않는다(호출하는 쪽에서 notify:false).
 */
import type { DeleteOptions } from '../shared/types';
import type { PurgeResult } from './purge';

const NOTIFICATION_ID = 'close-and-forget';
const BATCH_MS = 1500;

export type PurgeReason = 'close' | 'off' | 'recovery';

interface Batch {
  sites: Set<string>;
  deferredSites: Set<string>;
  clearedDeferred: Set<string>;
  items: DeleteOptions;
  failed: boolean;
  recovery: boolean;
}

let batch: Batch | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function getBatch(): Batch {
  if (!batch) {
    batch = {
      sites: new Set(),
      deferredSites: new Set(),
      clearedDeferred: new Set(),
      items: { history: false, cookies: false, cache: false },
      failed: false,
      recovery: false,
    };
  }
  return batch;
}

function schedule(): void {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const b = batch;
    batch = null;
    if (b) void show(compose(b));
  }, BATCH_MS);
}

function iconUrl(): string {
  const icons = chrome.runtime.getManifest().icons ?? {};
  const path = icons['128'] ?? icons['48'] ?? Object.values(icons)[0] ?? '';
  return chrome.runtime.getURL(path);
}

function siteLabel(sites: Set<string>): string {
  const list = [...sites];
  if (list.length === 0) return '';
  return list.length === 1 ? list[0] : `${list[0]} 외 ${list.length - 1}곳`;
}

function itemsLabel(opts: DeleteOptions): string {
  const items: string[] = [];
  if (opts.history) items.push('방문 기록');
  if (opts.cookies) items.push('쿠키');
  if (opts.cache) items.push('캐시');
  return items.join('·');
}

/** 받침 유무에 따라 을/를 */
function withObjectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const hasBatchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  return `${word}${hasBatchim ? '을' : '를'}`;
}

function compose(b: Batch): string {
  const lines: string[] = [];
  const items = itemsLabel(b.items);
  if (b.sites.size > 0 && items) {
    const prefix = b.recovery ? '지난번에 남은 기록을 정리했어요. ' : '';
    lines.push(`${prefix}${siteLabel(b.sites)}의 ${withObjectParticle(items)} 지웠어요.`);
  }
  if (b.deferredSites.size > 0) {
    lines.push(
      `다른 탭에 열려 있는 사이트(${siteLabel(b.deferredSites)})의 쿠키·사이트 데이터는 그 탭을 닫을 때 지워요.`,
    );
  }
  if (b.clearedDeferred.size > 0) {
    lines.push(`${siteLabel(b.clearedDeferred)}의 마지막 탭이 닫혀 미뤄 둔 쿠키·사이트 데이터를 지웠어요.`);
  }
  if (b.failed) {
    lines.push('일부를 지우지 못해 다음에 다시 시도해요.');
  }
  return lines.join('\n');
}

async function show(message: string): Promise<void> {
  if (!message) return;
  try {
    // 같은 ID로 만들면 이전 알림이 지워지고 새 알림으로 대체된다.
    await chrome.notifications.clear(NOTIFICATION_ID);
    await chrome.notifications.create(NOTIFICATION_ID, {
      type: 'basic',
      iconUrl: iconUrl(),
      title: 'Close & Forget',
      message,
      priority: 0,
    });
  } catch (err) {
    console.warn('[Close & Forget] 알림 실패', err);
  }
}

export function notifyPurged(result: PurgeResult, opts: DeleteOptions, reason: PurgeReason): void {
  if (result.sites.length === 0) return;
  const b = getBatch();
  result.sites.forEach((s) => b.sites.add(s));
  result.deferredSites.forEach((s) => b.deferredSites.add(s));
  b.items.history ||= opts.history;
  b.items.cookies ||= opts.cookies;
  b.items.cache ||= opts.cache;
  b.failed ||= result.failed.length > 0;
  b.recovery ||= reason === 'recovery';
  schedule();
}

export function notifyDeferredCleared(sites: string[]): void {
  if (sites.length === 0) return;
  const b = getBatch();
  sites.forEach((s) => b.clearedDeferred.add(s));
  schedule();
}
