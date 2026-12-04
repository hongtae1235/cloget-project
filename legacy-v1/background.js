/**
 * Close & Forget — 1차 버전 (F-01 ~ F-05)
 *
 * 저장 구조 (chrome.storage.local)
 *   "tab:<tabId>": { sid, urls: [..], closed?: true }
 *     - sid: storage.session에 두는 실행 ID. 크롬 재시작·확장 프로그램 새로고침 때 새로 만들어진다.
 *       sid가 다르면 크롬 재시작(잔여 목록) 또는 확장 프로그램 새로고침(ON 이어받기)이다.
 *     - closed: 탭은 닫혔지만 삭제에 실패한 주소가 남아 있다는 표시(다음 정리 때 다시 시도).
 *
 * 원칙
 *   - 상태를 메모리 변수에 두지 않고 매번 저장소에서 읽고 쓴다(서비스 워커 휴면 대응).
 *   - 모든 읽기·쓰기·삭제는 하나의 작업 큐에서 순서대로 처리한다(창 전체 닫기 대응).
 *   - 이벤트 리스너는 파일 최상단에서 동기적으로 등록한다.
 *   - 어떤 데이터도 외부로 보내지 않는다.
 */
'use strict';

const KEY_PREFIX = 'tab:';
const NOTICE_PREFIX = 'notice:'; // chrome.storage.session: ON 탭에서 열린 새 탭 안내 표시

const COLOR_ON = '#0F766E';
const COLOR_OFF_NOTICE = '#6B7280';

const TITLE_DEFAULT = 'Close & Forget · 클릭하면 이 탭을 ON/OFF';
const TITLE_ON = 'Close & Forget · ON — 탭을 닫거나 다시 눌러 끄면 방문 기록·쿠키·캐시를 지워요. 같은 사이트를 연 다른 탭도 로그아웃될 수 있어요.';
const TITLE_NOTICE = 'Close & Forget · ON 탭에서 열린 새 탭은 OFF예요. 기록이 남으니 지우려면 아이콘을 눌러 켜세요.';

// 정책서: 쿠키, 캐시, 로컬 저장소, IndexedDB, 서비스 워커 (사이트 단위)
// 다운로드·비밀번호·자동완성·북마크는 넣지 않는다.
const SITE_DATA_TYPES = {
  cookies: true,
  cache: true,
  cacheStorage: true,
  localStorage: true,
  indexedDB: true,
  serviceWorkers: true,
  fileSystems: true,
};

/* ------------------------------------------------------------------ */
/* 공통 유틸                                                           */
/* ------------------------------------------------------------------ */

const tabKey = (tabId) => `${KEY_PREFIX}${tabId}`;
const noticeKey = (tabId) => `${NOTICE_PREFIX}${tabId}`;

/** http/https 주소만 다룬다(chrome://, file:// 등은 무시). */
function isWebUrl(url) {
  if (typeof url !== 'string') return false;
  return url.startsWith('http://') || url.startsWith('https://');
}

/**
 * 크롬 새 탭 화면(구글 검색창이 보이는 첫 화면). 그 자체는 기록이 남지 않지만,
 * 여기서 미리 ON을 켜 두면 첫 이동부터 모을 수 있게 예외로 허용한다.
 */
function isNewTabUrl(url) {
  if (typeof url !== 'string') return false;
  return url.startsWith('chrome://newtab') || url.startsWith('chrome-search://local-ntp');
}

const LOG = (...args) => console.log('[Close & Forget]', ...args);

/** 정해진 시간 안에 끝나지 않으면 실패로 처리한다(API 호출이 멈춰 큐 전체가 막히는 것 방지). */
function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`시간 초과(${ms}ms): ${label}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const API_TIMEOUT_MS = 10000;
const TASK_TIMEOUT_MS = 30000;

/** 작업 큐: 이전 작업이 끝난 뒤 다음 작업을 실행한다. 멈춘 작업은 시간 초과 후 건너뛴다. */
let queue = Promise.resolve();
function enqueue(task, label = task.name || 'task') {
  const runTask = () => withTimeout(Promise.resolve().then(task), TASK_TIMEOUT_MS, label);
  const run = queue.then(runTask, runTask);
  queue = run.catch((err) => console.error('[Close & Forget]', label, err));
  return run;
}

/** 현재 크롬 실행(세션)의 ID. storage.session은 크롬을 다시 켜면 비워진다. */
let sidPromise = null;
function getSid() {
  if (!sidPromise) {
    sidPromise = (async () => {
      const { sid } = await chrome.storage.session.get('sid');
      if (sid) return sid;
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

async function getEntry(tabId) {
  const key = tabKey(tabId);
  const data = await chrome.storage.local.get(key);
  return data[key];
}

/** 현재 실행 중이고 아직 열려 있는 ON 탭인지 */
async function isActiveEntry(entry) {
  if (!entry || entry.closed) return false;
  return entry.sid === (await getSid());
}

/* ------------------------------------------------------------------ */
/* F-04 상태 표시                                                      */
/* ------------------------------------------------------------------ */

async function applyBadge(tabId) {
  const active = await isActiveEntry(await getEntry(tabId));
  let text = '';
  let color = COLOR_ON;
  let title = TITLE_DEFAULT;

  if (active) {
    text = 'ON';
    title = TITLE_ON;
  } else {
    const key = noticeKey(tabId);
    const notice = (await chrome.storage.session.get(key))[key];
    if (notice) {
      text = 'OFF';
      color = COLOR_OFF_NOTICE;
      title = TITLE_NOTICE;
    }
  }

  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color });
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ tabId, color: '#FFFFFF' });
    }
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setTitle({ tabId, title });
  } catch {
    // 이미 닫힌 탭이면 무시
  }
}

/* ------------------------------------------------------------------ */
/* F-01 탭별 ON/OFF                                                    */
/* ------------------------------------------------------------------ */

async function toggleTab(tab) {
  if (!tab || tab.id === undefined || tab.id < 0) return;
  // chrome:// 등 내부 페이지에서는 오류 없이 무시 (T-09). 단, 새 탭 화면은 미리 켤 수 있다.
  if (!isWebUrl(tab.url) && !isNewTabUrl(tab.url)) {
    LOG('웹 페이지가 아니라서 무시', tab.id, tab.url);
    return;
  }

  const key = tabKey(tab.id);
  const entry = await getEntry(tab.id);

  if (await isActiveEntry(entry)) {
    // ON → OFF: ON 동안 모은 주소를 그 자리에서 지우고 끈다 (T-03, 변경된 정책)
    // 삭제에 실패한 주소는 목록에 남겨 다음에 다시 시도한다.
    LOG('OFF — 지금까지의 기록 삭제', tab.id);
    await purgeEntry(key, entry);
  } else {
    LOG('ON', tab.id, tab.url);
    // 같은 키에 이전 실행의 잔여 목록이 있으면 덮어쓰기 전에 먼저 지운다.
    if (entry) await purgeEntry(key, entry);
    // OFF → ON: 현재 보고 있는 주소부터 목록에 넣는다(새 탭 화면이면 빈 목록으로 시작)
    await chrome.storage.local.set({
      [key]: { sid: await getSid(), urls: isWebUrl(tab.url) ? [tab.url] : [] },
    });
    await chrome.storage.session.remove(noticeKey(tab.id));
  }
  await applyBadge(tab.id);
}

/* ------------------------------------------------------------------ */
/* F-02 방문 주소 수집                                                  */
/* ------------------------------------------------------------------ */

async function addUrls(tabId, urls) {
  const webUrls = urls.filter(isWebUrl);
  if (webUrls.length === 0) return;

  const entry = await getEntry(tabId);
  if (!(await isActiveEntry(entry))) return;

  let changed = false;
  for (const url of webUrls) {
    if (!entry.urls.includes(url)) {
      entry.urls.push(url);
      changed = true;
    }
  }
  if (changed) {
    await chrome.storage.local.set({ [tabKey(tabId)]: entry });
  }
}

/** 크롬이 탭을 내부적으로 교체하면(프리렌더 등) 목록을 새 탭 ID로 옮긴다. */
async function moveEntry(addedTabId, removedTabId) {
  const entry = await getEntry(removedTabId);
  if (!entry) return;
  await chrome.storage.local.set({ [tabKey(addedTabId)]: entry });
  await chrome.storage.local.remove(tabKey(removedTabId));
  await applyBadge(addedTabId);
}

/* ------------------------------------------------------------------ */
/* F-03 닫을 때 삭제                                                    */
/* ------------------------------------------------------------------ */

/**
 * 주소 목록의 방문 기록과 사이트 데이터를 지운다.
 * @returns {Promise<string[]>} 삭제에 실패한 주소 목록
 */
async function purge(urls) {
  const targets = urls.filter(isWebUrl);
  if (targets.length === 0) return [];

  const failed = new Set();

  // 1) 방문 기록: 주소마다 삭제. #해시가 붙은 주소는 해시를 뗀 주소도 지운다.
  //    크롬 동기화가 켜져 있으면 삭제도 다른 기기로 동기화된다.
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

  // 2) 쿠키·캐시·사이트 저장소: 방문한 사이트(출처) 단위로 삭제.
  //    쿠키는 크롬 사양상 사이트 전체(example.com 등)에 대해 지워진다.
  const origins = [...new Set(targets.map((u) => new URL(u).origin))];
  try {
    await withTimeout(
      chrome.browsingData.remove({ since: 0, origins }, SITE_DATA_TYPES),
      API_TIMEOUT_MS,
      'browsingData.remove',
    );
  } catch (err) {
    console.warn('[Close & Forget] 사이트 데이터 삭제 실패', err);
    targets.forEach((u) => failed.add(u));
  }

  return [...failed];
}

/** 목록 하나를 처리한다. 성공하면 키를 지우고, 실패한 주소만 남긴다. */
async function purgeEntry(key, entry) {
  LOG('삭제 시작', key, (entry.urls || []).length, '개 주소');
  const failed = await purge(entry.urls || []);
  LOG('삭제 끝', key, failed.length ? `실패 ${failed.length}개(다음에 재시도)` : '성공');
  if (failed.length === 0) {
    await chrome.storage.local.remove(key);
  } else {
    await chrome.storage.local.set({ [key]: { ...entry, urls: failed, closed: true } });
  }
}

async function onTabClosed(tabId) {
  await chrome.storage.session.remove(noticeKey(tabId));
  const key = tabKey(tabId);
  const entry = await getEntry(tabId);
  if (!entry) return;
  // 현재 실행의 ON 탭이든 잔여 목록이든, 탭이 닫혔으면 지운다.
  await purgeEntry(key, entry);
}

/* ------------------------------------------------------------------ */
/* F-05 비정상 종료 복구                                                */
/* ------------------------------------------------------------------ */

/**
 * 남은 목록을 정리한다. 언제 불렸는지(mode)에 따라 판단이 다르다.
 *
 *  'startup'  크롬이 새로 켜짐(onStartup). 탭 ID가 모두 바뀌었으므로
 *             남은 목록은 전부 잔여 목록 → 모두 삭제. (크롬 강제 종료·컴퓨터 꺼짐)
 *
 *  'installed' 확장 프로그램 설치·업데이트·새로고침(onInstalled). 크롬은 그대로 켜져 있어
 *             탭 ID가 유지된다. storage.session이 비워져 sid는 새로 만들어지므로,
 *             아직 열려 있는 ON 탭은 새 sid로 이어받고(ON 유지), 닫힌 탭의 목록만 삭제한다.
 *
 *  'wake'     서비스 워커가 깨어남. 이미 닫힌 탭의 목록과 삭제 실패 목록만 정리한다.
 *             (열려 있는 탭은 건드리지 않는다)
 */
async function cleanupLeftovers(mode) {
  const sid = await getSid();
  const all = await chrome.storage.local.get(null);

  for (const [key, entry] of Object.entries(all)) {
    if (!key.startsWith(KEY_PREFIX)) continue;
    const tabId = Number(key.slice(KEY_PREFIX.length));

    if (!entry || mode === 'startup' || entry.closed === true) {
      await purgeEntry(key, entry || { urls: [] });
      continue;
    }

    let tab = null;
    try {
      tab = await chrome.tabs.get(tabId);
    } catch {
      tab = null;
    }
    if (!tab) {
      await purgeEntry(key, entry);
      continue;
    }

    if (entry.sid !== sid) {
      if (mode !== 'installed') continue; // 판단 보류: onStartup/onInstalled에서 처리
      // 같은 탭인지 한 번 더 확인: 탭의 현재 주소가 목록에 있거나 웹 페이지가 아니면 같은 탭으로 본다.
      const sameTab = !isWebUrl(tab.url) || entry.urls.includes(tab.url);
      if (!sameTab) {
        await purgeEntry(key, entry);
        continue;
      }
      await chrome.storage.local.set({ [key]: { ...entry, sid } });
      LOG('ON 상태 이어받음', tabId);
    }
    await applyBadge(tabId);
  }
}

/* ------------------------------------------------------------------ */
/* ON 탭에서 연 새 탭: 1차는 OFF 유지 + 안내                            */
/* ------------------------------------------------------------------ */

async function onTabCreated(tab) {
  if (tab.openerTabId === undefined || tab.id === undefined) return;
  // Ctrl+H(chrome://history), 새 탭 페이지 등 내부 페이지는 기록이 남지 않으므로 안내하지 않는다.
  const firstUrl = tab.pendingUrl || tab.url;
  if (firstUrl && !isWebUrl(firstUrl)) return;
  const opener = await getEntry(tab.openerTabId);
  if (!(await isActiveEntry(opener))) return;
  await chrome.storage.session.set({ [noticeKey(tab.id)]: true });
  await applyBadge(tab.id);
}

/* ------------------------------------------------------------------ */
/* 이벤트 등록 (최상단, 동기)                                            */
/* ------------------------------------------------------------------ */

chrome.action.onClicked.addListener((tab) => {
  LOG('아이콘 클릭', tab && tab.id);
  enqueue(() => toggleTab(tab), 'toggleTab');
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) {
    enqueue(() => addUrls(tabId, [changeInfo.url]));
  }
  // 페이지를 이동하면 탭별 배지가 초기화될 수 있어 다시 붙인다.
  if (changeInfo.url || changeInfo.status === 'loading') {
    enqueue(() => applyBadge(tabId));
  }
});

// 서버 리다이렉트(301/302 등)로 거쳐 간 중간 주소 수집.
// 관찰만 하고 요청을 막거나 바꾸지 않는다. 메인 페이지 요청만 본다.
chrome.webRequest.onBeforeRedirect.addListener(
  (details) => {
    if (details.tabId < 0) return;
    enqueue(() => addUrls(details.tabId, [details.url, details.redirectUrl]));
  },
  { urls: ['<all_urls>'], types: ['main_frame'] },
);

chrome.tabs.onReplaced.addListener((addedTabId, removedTabId) => {
  enqueue(() => moveEntry(addedTabId, removedTabId));
});

chrome.tabs.onCreated.addListener((tab) => {
  enqueue(() => onTabCreated(tab));
});

chrome.tabs.onRemoved.addListener((tabId) => {
  enqueue(() => onTabClosed(tabId));
});

chrome.runtime.onStartup.addListener(() => {
  enqueue(() => cleanupLeftovers('startup'), 'cleanup:startup');
});

chrome.runtime.onInstalled.addListener(() => {
  enqueue(() => cleanupLeftovers('installed'), 'cleanup:installed');
});

// 서비스 워커가 깨어날 때마다 닫힌 탭의 목록과 삭제 실패 목록을 확인한다.
enqueue(() => cleanupLeftovers('wake'), 'cleanup:wake');
