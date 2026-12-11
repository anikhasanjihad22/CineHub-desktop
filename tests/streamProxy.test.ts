import {describe, expect, it} from 'vitest';
import {hasCustomHeaders, playableUrl} from '../src/lib/streamProxy';

describe('streamProxy', () => {
  it('detects headers a <video> tag cannot send', () => {
    expect(hasCustomHeaders(undefined)).toBe(false);
    expect(hasCustomHeaders({})).toBe(false);
    expect(hasCustomHeaders({Referer: ''})).toBe(false);
    expect(hasCustomHeaders({Referer: 'https://site.example/'})).toBe(true);
  });
  it('plays the original url outside the desktop app', async () => {
    expect(await playableUrl('https://cdn.example/a.mp4', {Referer: 'https://x/'})).toBe('https://cdn.example/a.mp4');
  });
});
