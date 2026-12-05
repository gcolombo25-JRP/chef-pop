const ESCAPE_GUARD_KEY = 'chef_pop_ext_escape_tried';

export function isKakaoTalkInApp(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /KAKAOTALK/i.test(navigator.userAgent);
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent);
}

export function openInExternalBrowser(targetUrl?: string): void {
  if (typeof window === 'undefined') return;
  const rawUrl = targetUrl || window.location.href;

  try {
    const cleanUrl = new URL(rawUrl);
    // 버전 캐시 버스터 파라미터는 유지하되, 외부 브라우저로 깔끔하게 전달
    const finalUrl = cleanUrl.toString();
    window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(finalUrl)}`;

    // Android에서 kakaotalk://web/openExternal 이 차단/무시된 경우 Chrome intent 폴백
    if (isAndroidDevice() && cleanUrl.protocol === 'https:') {
      window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          const withoutScheme = finalUrl.replace(/^https?:\/\//i, '');
          window.location.href = `intent://${withoutScheme}#Intent;scheme=https;package=com.android.chrome;end`;
        }
      }, 400);
    }
  } catch {
    // ignore malformed URL
  }
}

export function tryAutoEscapeKakaoInApp(): boolean {
  if (typeof window === 'undefined' || !isKakaoTalkInApp()) return false;
  try {
    if (window.sessionStorage.getItem(ESCAPE_GUARD_KEY) === '1') {
      return false;
    }
    window.sessionStorage.setItem(ESCAPE_GUARD_KEY, '1');
  } catch {
    // ignore storage errors
  }
  openInExternalBrowser(window.location.href);
  return true;
}
