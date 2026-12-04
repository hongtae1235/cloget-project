import { useEffect, useState } from 'react';
import { getSettings, saveSettings } from '../shared/settings';
import type { Settings } from '../shared/types';
import { Logo, Switch } from '../ui/components';

type Row = { key: keyof Settings; title: string; desc: string };

const DELETE_ROWS: Row[] = [
  {
    key: 'deleteHistory',
    title: '방문 기록',
    desc: 'ON 탭에서 연 주소를 크롬 방문 기록에서 지워요. 동기화된 다른 기기에서도 함께 지워져요.',
  },
  {
    key: 'deleteCookies',
    title: '쿠키·로그인',
    desc: '방문한 사이트의 로그인 상태를 풀어요. 같은 사이트를 연 다른 탭도 로그아웃될 수 있어요.',
  },
  {
    key: 'deleteCache',
    title: '캐시·사이트 데이터',
    desc: '저장된 이미지, 로컬 저장소, IndexedDB, 서비스 워커를 지워요.',
  },
];

const BEHAVIOR_ROWS: Row[] = [
  {
    key: 'inheritNewTab',
    title: 'ON 탭에서 연 새 탭도 ON으로 열기',
    desc: '링크를 새 탭이나 새 창으로 열어도 기록이 남지 않아요.',
  },
  {
    key: 'notifyOnDelete',
    title: '삭제가 끝나면 알림 보여 주기',
    desc: '탭을 닫은 뒤 지운 항목을 짧게 알려 줘요.',
  },
  {
    key: 'deferWhileOpen',
    title: '같은 사이트가 열려 있으면 쿠키 삭제 미루기',
    desc: '마지막 탭이 닫힐 때 쿠키와 사이트 데이터를 지워서, 다른 탭이 갑자기 로그아웃되지 않아요.',
  },
];

export function Options() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  if (!settings) return null;

  // 바꾼 내용은 바로 저장한다(기획서 5장).
  const update = async (key: keyof Settings, value: boolean) => {
    setSettings({ ...settings, [key]: value });
    setSettings(await saveSettings({ [key]: value }));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  };

  const renderRows = (rows: Row[]) =>
    rows.map((row) => (
      <div className="row" key={row.key}>
        <div>
          <div className="row-title">{row.title}</div>
          <div className="row-desc">{row.desc}</div>
        </div>
        <Switch checked={settings[row.key]} onChange={(v) => update(row.key, v)} label={row.title} />
      </div>
    ));

  return (
    <>
      <header className="topbar">
        <Logo size={40} />
        <span className="version">버전 {chrome.runtime.getManifest().version}</span>
      </header>

      <main className="page">
        <h1>설정</h1>
        <p className="lead">
          ON으로 켠 탭을 닫을 때 무엇을 지울지 정해요. 바꾼 내용은 바로 저장돼요.
          <span className={`saved${saved ? ' show' : ''}`} role="status">
            {saved ? '저장됨' : ''}
          </span>
        </p>

        <section className="card">
          <h2>기본 삭제 항목</h2>
          <p className="card-note">새로 켜는 탭에 적용돼요. 탭마다 팝업에서 따로 바꿀 수 있어요.</p>
          {renderRows(DELETE_ROWS)}
        </section>

        <section className="card">
          <h2>동작</h2>
          {renderRows(BEHAVIOR_ROWS)}
          <p className="always-on">
            크롬이 강제 종료되면 다음에 크롬을 켤 때 남은 기록을 자동으로 지워요. 이 기능은 항상 켜져 있어요.
          </p>
        </section>

        <section className="card">
          <h2>이 프로그램이 지울 수 없는 기록</h2>
          <div className="box warn-box">
            <div className="box-title">구글 계정 '내 활동'과 구글 검색 기록</div>
            <p>
              구글 서버에 저장돼서 확장 프로그램이 접근할 수 없어요. 구글 계정의 '웹 및 앱 활동'에서 'Chrome 기록
              포함'을 끄거나 자동 삭제를 설정하세요.
            </p>
            <a href="https://myactivity.google.com/" target="_blank" rel="noreferrer">
              구글 '내 활동' 열기
            </a>
          </div>
          <div className="box">
            <div className="box-title">회사·학교 네트워크, 통신사, 사이트 서버의 기록</div>
            <p>내 컴퓨터 밖에 남는 기록이라 지울 수 없어요.</p>
          </div>
          <div className="box">
            <div className="box-title">다운로드 기록, 저장된 비밀번호, 자동완성, 북마크</div>
            <p>다른 사이트에도 영향을 줘서 일부러 지우지 않아요.</p>
          </div>
        </section>

        <section className="card">
          <h2>개인정보 처리</h2>
          <p className="plain">
            ON 탭에서 방문한 주소는 삭제가 끝나면 바로 지워요. 어떤 데이터도 외부 서버로 보내거나 분석용으로 모으지
            않아요.
          </p>
          <a href={chrome.runtime.getURL('privacy.html')} target="_blank" rel="noreferrer">
            개인정보처리방침 보기
          </a>
        </section>
      </main>
    </>
  );
}
