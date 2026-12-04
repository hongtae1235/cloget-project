import type { DeleteOptions, Settings } from './types';

export const SETTINGS_KEY = 'settings';

export const DEFAULT_SETTINGS: Settings = {
  deleteHistory: true,
  deleteCookies: true,
  deleteCache: true,
  inheritNewTab: true, // 결정 사항 ②: 기본 켜짐
  notifyOnDelete: true,
  deferWhileOpen: false, // 기본 꺼짐: 1단계 T-08 결과(함께 로그아웃) 유지
};

export const ALL_ON: DeleteOptions = { history: true, cookies: true, cache: true };

export async function getSettings(): Promise<Settings> {
  const data = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(data[SETTINGS_KEY] as Partial<Settings> | undefined) };
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

export function defaultOptions(s: Settings): DeleteOptions {
  return { history: s.deleteHistory, cookies: s.deleteCookies, cache: s.deleteCache };
}
