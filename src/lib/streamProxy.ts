const inTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** Headers a plain <video> element can never send, so the stream has to go through the local proxy. */
export const hasCustomHeaders = (headers?: Record<string, unknown> | null): boolean =>
  !!headers && Object.values(headers).some(v => typeof v === 'string' && v.length > 0);

/**
 * Direct video files (mp4 / mkv / webm) that need Referer, User-Agent, Origin or Cookie cannot be
 * loaded by a <video> tag. In the desktop app they are registered with the local media proxy
 * (Rust, see src-tauri/src/stream_proxy.rs), which adds the real headers and keeps seeking working.
 * Streams without special headers, and the browser dev build, play the original URL directly.
 */
export const playableUrl = async (link: string, headers?: Record<string, unknown> | null): Promise<string> => {
  if (!inTauri() || !hasCustomHeaders(headers) || !/^https?:/i.test(link)) return link;
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers!)) if (typeof v === 'string' && v) clean[k] = v;
  const {invoke} = await import('@tauri-apps/api/core');
  return invoke<string>('stream_register', {url: link, headers: clean});
};
