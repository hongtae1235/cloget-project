import { getDomain } from 'tldts';
import type { PageKind } from './types';

/** http/https 주소만 다룬다(chrome://, file:// 등은 무시). */
export function isWebUrl(url: unknown): url is string {
  return typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'));
}

/** 크롬 새 탭 화면. 기록은 남지 않지만 여기서 미리 ON을 켤 수 있다. */
export function isNewTabUrl(url: unknown): url is string {
  return (
    typeof url === 'string' &&
    (url.startsWith('chrome://newtab') || url.startsWith('chrome-search://local-ntp'))
  );
}

export function pageKind(url: unknown): PageKind {
  if (isWebUrl(url)) return 'web';
  if (isNewTabUrl(url)) return 'newtab';
  return 'unsupported';
}

/**
 * 같은 사이트 판단용 키(등록 가능한 도메인, 예: mail.naver.com → naver.com, a.co.kr → a.co.kr).
 * 공개 도메인 목록은 빌드에 포함되어 있어 외부 통신이 없다.
 */
export function siteOf(url: string): string {
  try {
    const host = new URL(url).hostname;
    return getDomain(host) ?? host;
  } catch {
    return '';
  }
}

export function hostOf(url: unknown): string {
  if (typeof url !== 'string') return '';
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}
