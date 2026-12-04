/**
 * 저장소·작업 큐·세션 ID (1단계 background.js에서 그대로 옮김)
 *
 * storage.local
 *   "tab:<tabId>"    TabEntry    ON 탭이 방문한 주소 목록
 *   "pending:<site>" PendingEntry 미뤄 둔 쿠키·사이트 데이터 삭제
 *   "settings"       Settings
 * storage.session
 *   "sid"            크롬 실행(또는 확장 프로그램 로드)마다 새로 만드는 ID
 *   "notice:<tabId>" ON 탭에서 열린 OFF 새 탭 안내
 */
import type { PendingEntry, TabEntry } from '../shared/types';

export const KEY_PREFIX = 'tab:';
export const PENDING_PREFIX = 'pending:';
const NOTICE_PREFIX = 'notice:';

export const tabKey = (tabId: number) => `${KEY_PREFIX}${tabId}`;
export const pendingKey = (site: string) => `${PENDING_PREFIX}${site}`;
export const noticeKey = (tabId: number) => `${NOTICE_PREFIX}${tabId}`;

export const LOG = (...args: unknown[]) => console.log('[Close & Forget]', ...args);

export const API_TIMEOUT_MS = 10000;
const TASK_TIMEOUT_MS = 30000;

/** 정해진 시간 안에 끝나지 않으면 실패로 처리한다(API 호출이 멈춰 큐 전체가 막히는 것 방지). */
export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`시간 초과(${ms}ms): ${label}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** 작업 큐: 이전 작업이 끝난 뒤 다음 작업을 실행한다. 멈춘 작업은 시간 초과 후 건너뛴다. */
let queue: Promise<unknown> = Promise.resolve();
export function enqueue<T>(task: () => Promise<T>, label: string): Promise<T> {
  const runTask = () => withTimeout(Promise.resolve().then(task), TASK_TIMEOUT_MS, label);
  const run = queue.then(runTask, runTask);
  queue = run.catch((err) => console.error('[Close & Forget]', label, err));
  return run;
}

/** 현재 실행의 ID. storage.session은 크롬 재시작·확장 프로그램 새로고침 때 비워진다. */
let sidPromise: Promise<string> | null = null;
export function getSid(): Promise<string> {
  if (!sidPromise) {
    sidPromise = (async () => {
      const { sid } = await chrome.storage.session.get('sid');
      if (typeof sid === 'string') return sid;
      const created = crypto.randomUUID();
      await chrome.storage.session.set({ sid: created });
      return created;
    })().catch((err) => {
      sidPromise = null;
      throw err;
    });
  }
  return sidPromise;
}

export async function getEntry(tabId: number): Promise<TabEntry | undefined> {
  const key = tabKey(tabId);
  const data = await chrome.storage.local.get(key);
  return data[key] as TabEntry | undefined;
}

export async function setEntry(tabId: number, entry: TabEntry): Promise<void> {
  await chrome.storage.local.set({ [tabKey(tabId)]: entry });
}

/** 현재 실행 중이고 아직 열려 있는 ON 탭인지 */
export async function isActiveEntry(entry: TabEntry | undefined): Promise<boolean> {
  if (!entry || entry.closed) return false;
  return entry.sid === (await getSid());
}

export async function getAllByPrefix<T>(prefix: string): Promise<Array<[string, T]>> {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all).filter(([k]) => k.startsWith(prefix)) as Array<[string, T]>;
}

export async function getPending(site: string): Promise<PendingEntry | undefined> {
  const key = pendingKey(site);
  const data = await chrome.storage.local.get(key);
  return data[key] as PendingEntry | undefined;
}

export async function hasNotice(tabId: number): Promise<boolean> {
  const key = noticeKey(tabId);
  const data = await chrome.storage.session.get(key);
  return Boolean(data[key]);
}

export async function setNotice(tabId: number, on: boolean): Promise<void> {
  if (on) await chrome.storage.session.set({ [noticeKey(tabId)]: true });
  else await chrome.storage.session.remove(noticeKey(tabId));
}
