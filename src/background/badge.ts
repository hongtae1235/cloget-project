/** F-04 상태 표시 (1단계와 동일) */
import { getEntry, hasNotice, isActiveEntry } from './store';

const COLOR_ON = '#0F766E';
const COLOR_OFF_NOTICE = '#6B7280';

const TITLE_DEFAULT = 'Close & Forget';
const TITLE_ON =
  'Close & Forget · ON — 탭을 닫거나 끄면 기록을 지워요. 같은 사이트를 연 다른 탭도 로그아웃될 수 있어요.';
const TITLE_NOTICE =
  'Close & Forget · ON 탭에서 열린 새 탭은 OFF예요. 기록이 남으니 지우려면 아이콘을 눌러 켜세요.';

export async function applyBadge(tabId: number): Promise<void> {
  const active = await isActiveEntry(await getEntry(tabId));
  let text = '';
  let color = COLOR_ON;
  let title = TITLE_DEFAULT;

  if (active) {
    text = 'ON';
    title = TITLE_ON;
  } else if (await hasNotice(tabId)) {
    text = 'OFF';
    color = COLOR_OFF_NOTICE;
    title = TITLE_NOTICE;
  }

  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color });
    await chrome.action.setBadgeTextColor?.({ tabId, color: '#FFFFFF' });
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setTitle({ tabId, title });
  } catch {
    // 이미 닫힌 탭이면 무시
  }
}
