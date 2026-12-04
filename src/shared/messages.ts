import type { DeleteOptions, PopupState } from './types';

/** 팝업 → 백그라운드 메시지. 상태 변경은 모두 백그라운드의 작업 큐에서 처리한다. */
export type Request =
  | { type: 'getState'; tabId: number }
  | { type: 'setActive'; tabId: number; active: boolean; opts: DeleteOptions }
  | { type: 'setOpts'; tabId: number; opts: DeleteOptions };

export type Response = { ok: true; state: PopupState } | { ok: false; error: string };

export async function send(req: Request): Promise<PopupState> {
  const res = (await chrome.runtime.sendMessage(req)) as Response | undefined;
  if (!res) throw new Error('응답이 없어요');
  if (!res.ok) throw new Error(res.error);
  return res.state;
}
