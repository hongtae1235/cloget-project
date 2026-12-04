import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json' with { type: 'json' };

const icons = {
  16: 'src/assets/icons/icon16.png',
  32: 'src/assets/icons/icon32.png',
  48: 'src/assets/icons/icon48.png',
  128: 'src/assets/icons/icon128.png',
};

export default defineManifest({
  manifest_version: 3,
  name: 'Close & Forget',
  version: pkg.version,
  description:
    '고른 탭만, 닫는 순간 그 탭의 방문 기록·쿠키·캐시를 지워요. 내 브라우저에 남는 기록만 지웁니다.',
  minimum_chrome_version: '116',
  // 권한 정의서 5개 + webRequest(리다이렉트 중간 주소) + notifications(F-08 삭제 완료 알림)
  permissions: ['tabs', 'history', 'browsingData', 'storage', 'webRequest', 'notifications'],
  host_permissions: ['<all_urls>'],
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  action: {
    default_title: 'Close & Forget',
    default_popup: 'src/popup/index.html',
    default_icon: icons,
  },
  options_page: 'src/options/index.html',
  icons,
});
