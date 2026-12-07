import { describe, it, expect } from 'vitest';
import { parseAuthorFromTitle, isTrustedPost } from '../src/scraper/reddit.js';

describe('Reddit Scraper Parser Helpers', () => {
  describe('parseAuthorFromTitle', () => {
    it('대괄호 안에 공신력 기자가 명시된 경우 저자 이름을 올바르게 추출해야 합니다', () => {
      const title = '[David Ornstein] Arsenal agree personal terms with midfielder';
      expect(parseAuthorFromTitle(title)).toBe('David Ornstein');
    });

    it('대괄호는 없으나 제목 텍스트 중간에 기자 이름이 포함된 경우 맵핑된 이름을 반환해야 합니다', () => {
      const title = 'Romano: Arsenal have submitted a new bid';
      expect(parseAuthorFromTitle(title)).toBe('Fabrizio Romano');
    });

    it('공신력 있는 기자 키워드가 매칭되지 않으면 기본값인 r/Gunners를 반환해야 합니다', () => {
      const title = '[Daily Mail] Arsenal interested in backup goalkeeper';
      expect(parseAuthorFromTitle(title)).toBe('r/Gunners');
    });

    it('새로 추가된 2티어 기자(Wheatley)도 맵핑된 이름을 반환해야 합니다', () => {
      const title = 'Wheatley: Arsenal move to conclude deal in coming days';
      expect(parseAuthorFromTitle(title)).toBe('Chris Wheatley');
    });

    it('매체 이름(BBC Sport)만 있고 기자 이름이 없으면 r/Gunners를 반환해야 합니다', () => {
      const title = 'Arsenal target agrees to move, BBC Sport reports';
      expect(parseAuthorFromTitle(title)).toBe('r/Gunners');
    });

    it('"volley"처럼 James Olley 키워드와 겹치는 일반 단어는 오탐되지 않아야 합니다', () => {
      const title = "Odegaard's stunning volley wins it for Arsenal";
      expect(parseAuthorFromTitle(title)).toBe('r/Gunners');
    });
  });

  describe('isTrustedPost', () => {
    it('매체 이름만 있는 글은 거짓(false)을 반환해야 합니다 (기자 단위 엄격 필터)', () => {
      expect(isTrustedPost('[The Athletic] Arsenal player ratings vs Spurs')).toBe(false);
    });

    it('"times"처럼 일반 단어와 겹치는 매체 이름으로 오탐되지 않아야 합니다', () => {
      expect(isTrustedPost('Saka has scored three times in his last four games')).toBe(false);
    });

    it('제목에 신뢰 기자 키워드가 포함된 글은 참(true)을 반환해야 합니다', () => {
      const title = 'David Ornstein reporting updates on Arsenal transfers';
      expect(isTrustedPost(title)).toBe(true);
    });

    it('신뢰 기자 키워드를 포함하지 않으면 거짓(false)을 반환해야 합니다', () => {
      const title = 'What do you think about our new home kit?';
      expect(isTrustedPost(title)).toBe(false);
    });

    it('제목에 새로 추가된 기자(Kinsella) 키워드가 포함되면 참(true)을 반환해야 합니다', () => {
      const title = 'Kinsella: Arsenal set to announce new signing this week';
      expect(isTrustedPost(title)).toBe(true);
    });
  });
});
