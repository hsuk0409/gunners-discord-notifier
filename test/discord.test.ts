import { describe, it, expect } from 'vitest';
import { buildKakaoShareUrl } from '../src/discord.js';

describe('buildKakaoShareUrl', () => {
  it('제목과 원본 링크를 쿼리스트링으로 인코딩한 공유 페이지 URL을 생성해야 합니다', () => {
    const url = buildKakaoShareUrl('오르스테인: 아스날 새 미드필더 영입 근접', 'https://example.com/article?id=1&ref=twitter');

    expect(url!.startsWith('https://hsuk0409.github.io/gunners-discord-notifier/share.html?')).toBe(true);

    const parsed = new URL(url!);
    expect(parsed.searchParams.get('title')).toBe('오르스테인: 아스날 새 미드필더 영입 근접');
    expect(parsed.searchParams.get('url')).toBe('https://example.com/article?id=1&ref=twitter');
  });

  it('한글 제목이 길면 제목을 줄여 Discord 버튼 제한(512자)을 지키고 기사 링크는 보존해야 합니다', () => {
    const article = 'https://www.theguardian.com/football/2026/dec/20/arsenal-manchester-united-premier-league-match-report';
    const title = '아스날의 공세에 저항한 맨체스터 유나이티드는 크리스마스에 프리미어 리그 최하위를 기록했습니다. '.repeat(2);
    const url = buildKakaoShareUrl(title, article)!;

    expect(url.length).toBeLessThanOrEqual(512);
    const params = new URL(url).searchParams;
    expect(params.get('url')).toBe(article);
    expect(params.get('title')).toMatch(/^아스날의 공세에 .*…$/);
  });

  it('기사 링크만으로 제한을 넘으면 undefined 를 반환해야 합니다', () => {
    expect(buildKakaoShareUrl('제목', `https://example.com/${'a'.repeat(500)}`)).toBeUndefined();
  });
});
