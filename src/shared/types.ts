/** 탭 하나에서 지울 항목 (F-06) */
export interface DeleteOptions {
  history: boolean;
  cookies: boolean;
  /** 캐시·사이트 데이터: 캐시, Cache Storage, 로컬 저장소, IndexedDB, 서비스 워커, 파일 시스템 */
  cache: boolean;
}

/** 설정 페이지에서 바꾸는 값. 기획서 8장 settings 구조를 따른다. */
export interface Settings {
  deleteHistory: boolean;
  deleteCookies: boolean;
  deleteCache: boolean;
  /** F-07: ON 탭에서 연 새 탭도 ON */
  inheritNewTab: boolean;
  /** F-08: 삭제가 끝나면 알림 */
  notifyOnDelete: boolean;
  /** 같은 사이트가 다른 탭에 열려 있으면 쿠키·사이트 데이터 삭제를 마지막 탭이 닫힐 때까지 미룬다 */
  deferWhileOpen: boolean;
}

/** storage.local "tab:<tabId>" */
export interface TabEntry {
  sid: string;
  urls: string[];
  /** 1단계에서 만든 목록에는 없을 수 있다(없으면 전부 지움). */
  opts?: DeleteOptions;
  /** 탭은 닫혔지만 삭제에 실패한 주소가 남아 있음 */
  closed?: true;
}

/** storage.local "pending:<site>" — 미뤄 둔 쿠키·사이트 데이터 삭제 */
export interface PendingEntry {
  origins: string[];
  cookies: boolean;
  cache: boolean;
}

export type PageKind = 'web' | 'newtab' | 'unsupported';

export interface PopupState {
  tabId: number;
  kind: PageKind;
  host: string;
  active: boolean;
  opts: DeleteOptions;
  deferWhileOpen: boolean;
}
