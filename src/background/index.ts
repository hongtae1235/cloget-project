/**
 * Close & Forget — 백그라운드 서비스 워커 (2차)
 *
 * 원칙 (1단계와 동일)
 *   - 상태를 메모리 변수에 두지 않고 매번 저장소에서 읽고 쓴다(서비스 워커 휴면 대응).
 *   - 모든 읽기·쓰기·삭제는 하나의 작업 큐에서 순서대로 처리한다(창 전체 닫기 대응).
 *   - 이벤트 리스너는 파일 최상단에서 동기적으로 등록한다.
 *   - 어떤 데이터도 외부로 보내지 않는다.
 *
 * 2차에서 아이콘 클릭은 "바로 전환" 대신 "팝업 열기"가 된다(manifest의 default_popup).
 */
import type { Request, Response } from '../shared/messages';
import { applyBadge } from './badge';
import { cleanupLeftovers } from './recovery';
import { enqueue } from './store';
import {
  addUrls,
  checkPending,
  getState,
  moveEntry,
  onTabClosed,
  onTabCreated,
  setActive,
  setOpts,
} from './tabs';

/* 팝업 메시지 ------------------------------------------------------- */

chrome.runtime.onMessage.addListener((req: Request, sender, sendResponse: (res: Response) => void) => {
  if (sender.id !== chrome.runtime.id) return false;

  const task = () => {
    switch (req.type) {
      case 'getState':
        return getState(req.tabId);
      case 'setActive':
        return setActive(req.tabId, req.active, req.opts);
      case 'setOpts':
        return setOpts(req.tabId, req.opts);
    }
  };

  enqueue(task, `message:${req.type}`).then(
    (state) => sendResponse({ ok: true, state }),
    (err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }),
  );
  return true; // 비동기 응답
});

/* 탭 이벤트 --------------------------------------------------------- */

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) {
    const url = changeInfo.url;
    enqueue(() => addUrls(tabId, [url]), 'addUrls');
    // 탭이 사이트를 떠났다면, 미뤄 둔 삭제의 마지막 탭이었을 수 있다.
    enqueue(() => checkPending('check'), 'checkPending');
  }
  // 페이지를 이동하면 탭별 배지가 초기화될 수 있어 다시 붙인다.
  if (changeInfo.url || changeInfo.status === 'loading') {
    enqueue(() => applyBadge(tabId), 'applyBadge');
  }
});

// 서버 리다이렉트(301/302 등)로 거쳐 간 중간 주소 수집.
// 관찰만 하고 요청을 막거나 바꾸지 않는다. 메인 페이지 요청만 본다.
chrome.webRequest.onBeforeRedirect.addListener(
  (details) => {
    if (details.tabId < 0) return;
    enqueue(() => addUrls(details.tabId, [details.url, details.redirectUrl]), 'addUrls:redirect');
  },
  { urls: ['<all_urls>'], types: ['main_frame'] },
);

chrome.tabs.onReplaced.addListener((addedTabId, removedTabId) => {
  enqueue(() => moveEntry(addedTabId, removedTabId), 'moveEntry');
});

chrome.tabs.onCreated.addListener((tab) => {
  enqueue(() => onTabCreated(tab), 'onTabCreated');
});

chrome.tabs.onRemoved.addListener((tabId) => {
  enqueue(() => onTabClosed(tabId), 'onTabClosed');
});

/* 시작·설치 --------------------------------------------------------- */

chrome.runtime.onStartup.addListener(() => {
  enqueue(() => cleanupLeftovers('startup'), 'cleanup:startup');
});

chrome.runtime.onInstalled.addListener(() => {
  enqueue(() => cleanupLeftovers('installed'), 'cleanup:installed');
});

// 서비스 워커가 깨어날 때마다 닫힌 탭의 목록과 삭제 실패 목록을 확인한다.
enqueue(() => cleanupLeftovers('wake'), 'cleanup:wake');
