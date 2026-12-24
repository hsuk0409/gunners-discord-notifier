import { describe, it, expect } from 'vitest';
import { parsePosts, toNewsItem } from '../src/scraper/telegram.js';

const block = (id: number, body: string) => `<div data-post="FabrizioRomanoTG/${id}" data-view="x">
  ${body && `<div class="tgme_widget_message_text js-message_text" dir="auto">${body}</div>`}
  <time class="message_video_duration">0:12</time><time datetime="2026-12-23T14:53:00+00:00" class="time">14:53</time></div>`;
const NOW = Date.parse('2026-12-24T12:00:00Z');

describe('parsePosts', () => {
  it('태그·엔티티를 풀고 X 단축 링크와 서명을 지워야 합니다', () => {
    const [post] = parsePosts(block(7, '<i class="emoji"><b>🚨</b></i> Arteta: “We&#39;re <a href="#">fine</a>” &amp; calm.<br/><br/>Second line.<br/><a>https://t.co/AbC1</a><br/>— Fabrizio Romano (<a>@FabrizioRomano</a>) <a>Dec 23, 2026</a>'));
    expect(post).toEqual({ id: 7, timestamp: '2026-12-23T14:53:00.000Z', text: '🚨 Arteta: “We\'re fine” & calm.\n\nSecond line.' });
  });

  it('사진만 있는 글이 다음 글의 본문을 가져가지 않아야 합니다', () => {
    const posts = parsePosts(block(1, '') + block(2, 'Arsenal'));
    expect(posts.map(p => [p.id, p.text])).toEqual([[1, ''], [2, 'Arsenal']]);
  });

  it('글이 없는 페이지는 빈 배열이어야 합니다', () => {
    expect(parsePosts('<html>blocked</html>')).toEqual([]);
  });
});

describe('toNewsItem', () => {
  const post = (text: string, timestamp = '2026-12-23T14:53:00Z') => ({ id: 9, timestamp, text });

  it('첫 줄은 제목, 나머지는 본문으로 나누고 글 주소를 붙여야 합니다', () => {
    expect(toNewsItem(post('🚨 Arsenal sign X\n\nDetails.'), NOW)).toMatchObject({
      title: '🚨 Arsenal sign X', excerpt: 'Details.', url: 'https://t.me/FabrizioRomanoTG/9', author: 'Fabrizio Romano', source: 'telegram',
    });
  });

  it.each(['Mikel Arteta: “fine”', 'FT: Arsenal-Man Utd 3-2', 'New YouTube Video! ARSENAL BID'])('발언·결과·영상 안내도 통과해야 합니다: %s', text => {
    expect(toNewsItem(post(text), NOW)).toBeDefined();
  });

  it('아스날과 무관하거나 3일 지난 글은 제외해야 합니다', () => {
    expect(toNewsItem(post('Liverpool sign Y'), NOW)).toBeUndefined();
    expect(toNewsItem(post('Arsenal sign X', '2026-12-20T00:00:00Z'), NOW)).toBeUndefined();
  });
});
