import { useEffect, useState } from 'react';
import { send } from '../shared/messages';
import type { DeleteOptions, PopupState } from '../shared/types';
import { Logo, Switch } from '../ui/components';

const ITEMS: Array<{ key: keyof DeleteOptions; title: string; desc: string }> = [
  { key: 'history', title: '방문 기록', desc: '이 탭에서 연 주소를 기록에서 삭제' },
  { key: 'cookies', title: '쿠키·로그인', desc: '방문한 사이트의 로그인 상태 해제' },
  { key: 'cache', title: '캐시·사이트 데이터', desc: '저장된 이미지와 사이트 저장소 삭제' },
];

async function currentTabId(): Promise<number> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) throw new Error('현재 탭을 찾지 못했어요');
  return tab.id;
}

export function Popup() {
  const [state, setState] = useState<PopupState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    currentTabId()
      .then((tabId) => send({ type: 'getState', tabId }))
      .then(setState)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <div className="popup"><p className="error">{error}</p></div>;
  if (!state) return <div className="popup" aria-busy="true" />;

  const supported = state.kind !== 'unsupported';

  const run = async (fn: () => Promise<PopupState>) => {
    setBusy(true);
    try {
      setState(await fn());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (next: boolean) =>
    run(() => send({ type: 'setActive', tabId: state.tabId, active: next, opts: state.opts }));

  const changeOpt = (key: keyof DeleteOptions, value: boolean) => {
    const opts = { ...state.opts, [key]: value };
    if (state.active) {
      run(() => send({ type: 'setOpts', tabId: state.tabId, opts }));
    } else {
      // 꺼져 있을 때 고른 항목은 켤 때 적용된다.
      setState({ ...state, opts });
    }
  };

  const subtitle = !supported
    ? '이 페이지에서는 사용할 수 없습니다'
    : state.active
      ? 'ON · 탭을 닫거나 끄면 아래 항목을 지워요'
      : state.kind === 'newtab'
        ? 'OFF · 켜 두면 여기서 이동하는 곳부터 지워요'
        : 'OFF · 켜면 탭을 닫을 때 기록을 지워요';

  const siteDataOn = state.opts.cookies || state.opts.cache;

  return (
    <div className="popup">
      <header className="popup-header">
        <Logo size={36} />
        <button
          type="button"
          className="icon-button"
          aria-label="설정 열기"
          title="설정"
          onClick={() => chrome.runtime.openOptionsPage()}
        >
          <GearIcon />
        </button>
      </header>

      <main className="popup-body">
        <section>
          <div className="label">현재 탭</div>
          <div className="host">
            {state.kind === 'newtab' ? '새 탭' : state.kind === 'unsupported' ? '크롬 내부 페이지' : state.host}
          </div>
        </section>

        <section className={`toggle-card${state.active ? ' is-on' : ''}${supported ? '' : ' is-disabled'}`}>
          <div>
            <div className="toggle-title">이 탭 기록 안 남기기</div>
            <div className="toggle-sub">{subtitle}</div>
          </div>
          <Switch
            checked={state.active}
            onChange={toggle}
            label="이 탭 기록 안 남기기"
            disabled={!supported || busy}
          />
        </section>

        {supported && (
          <>
            <section>
              <div className="section-title">탭을 닫으면 지울 항목</div>
              <ul className="items">
                {ITEMS.map((item) => (
                  <li key={item.key}>
                    <label className="item">
                      <input
                        type="checkbox"
                        checked={state.opts[item.key]}
                        disabled={busy}
                        onChange={(e) => changeOpt(item.key, e.target.checked)}
                      />
                      <span className="checkmark" aria-hidden="true" />
                      <span>
                        <span className="item-title">{item.title}</span>
                        <span className="item-desc">{item.desc}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>

            {siteDataOn && !state.deferWhileOpen && (
              <div className="warn" role="note">
                <WarnIcon />
                <span>같은 사이트를 연 다른 탭도 함께 로그아웃될 수 있어요.</span>
              </div>
            )}
            {siteDataOn && state.deferWhileOpen && (
              <div className="info" role="note">
                같은 사이트를 연 다른 탭이 있으면, 그 사이트의 마지막 탭이 닫힐 때 쿠키와 사이트 데이터를 지워요.
              </div>
            )}
          </>
        )}

        <div className="info">
          내 브라우저에 남는 기록만 지워요. 구글 계정 '내 활동', 회사·통신사 네트워크, 방문한 사이트 서버의 기록은 지울
          수 없어요.
        </div>
      </main>

      <footer className="popup-footer">
        <span>데이터는 이 기기 밖으로 보내지 않아요</span>
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            chrome.runtime.openOptionsPage();
          }}
        >
          설정
        </a>
      </footer>
    </div>
  );
}

function GearIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}
