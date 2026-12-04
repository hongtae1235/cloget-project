import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.config.ts';

export default defineConfig({
  plugins: [react(), crx({ manifest })],
  build: {
    // 원격 코드 없이 확장 프로그램 안에 모두 포함한다.
    sourcemap: false,
    // 크롬은 modulepreload를 기본 지원하므로 fetch를 쓰는 폴리필을 넣지 않는다.
    modulePreload: { polyfill: false },
  },
});
