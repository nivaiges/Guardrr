import {
  NOVELTY_VOICE_NAMES,
  VOICE_SEARCH_THRESHOLD,
  VoiceInfo,
  isNoveltyVoice,
  noVoiceMatchText,
  noveltyToggleLabel,
  voiceListView,
  voiceMatches,
} from '..';

const ios = (name: string, extra: Partial<VoiceInfo> = {}): VoiceInfo => ({
  identifier: `com.apple.voice.compact.en-US.${name}`,
  name,
  quality: 'Default',
  language: 'en-US',
  ...extra,
});
const novelty = (name: string): VoiceInfo => ({
  identifier: `com.apple.speech.synthesis.voice.${name.replace(/ /g, '')}`,
  name,
  quality: 'Default',
  language: 'en-US',
});

const SAMANTHA = ios('Samantha');
const DANIEL = ios('Daniel', {
  identifier: 'com.apple.voice.enhanced.en-GB.Daniel',
  quality: 'Enhanced',
  language: 'en-GB',
});
const BUBBLES = novelty('Bubbles');
const BAD_NEWS = novelty('Bad News');
const FRED = novelty('Fred');

describe('isNoveltyVoice', () => {
  it('spots Apple novelty voices, with or without spaces in the name', () => {
    expect(isNoveltyVoice(BUBBLES)).toBe(true);
    expect(isNoveltyVoice(BAD_NEWS)).toBe(true);
    expect(isNoveltyVoice(novelty('Zarvox'))).toBe(true);
    expect(isNoveltyVoice(novelty('Pipe Organ'))).toBe(true);
  });

  it('keeps ordinary voices, including the plain MacinTalk ones', () => {
    expect(isNoveltyVoice(SAMANTHA)).toBe(false);
    expect(isNoveltyVoice(DANIEL)).toBe(false);
    expect(isNoveltyVoice(FRED)).toBe(false);
  });

  it('spots them on the web, where the identifier is the name', () => {
    expect(isNoveltyVoice({ ...BUBBLES, identifier: 'Bubbles' })).toBe(true);
  });

  it("doesn't hide a non-Apple voice that shares a novelty name", () => {
    expect(
      isNoveltyVoice({ identifier: 'acme-organ-1', name: 'Organ', quality: '', language: 'en' }),
    ).toBe(false);
  });

  it('lists names in their squashed, lower-case form', () => {
    for (const name of NOVELTY_VOICE_NAMES) expect(name).toMatch(/^[a-z]+$/);
  });
});

describe('voiceMatches', () => {
  it('matches every typed word against the label, in any order, any case', () => {
    expect(voiceMatches(DANIEL, 'dan')).toBe(true);
    expect(voiceMatches(DANIEL, 'uk enh')).toBe(true);
    expect(voiceMatches(DANIEL, 'ENHANCED daniel')).toBe(true);
    expect(voiceMatches(DANIEL, 'dan us')).toBe(false);
  });

  it('matches anything for an empty or blank query', () => {
    expect(voiceMatches(SAMANTHA, '')).toBe(true);
    expect(voiceMatches(SAMANTHA, '   ')).toBe(true);
  });
});

describe('voiceListView', () => {
  const short = [SAMANTHA, DANIEL, BUBBLES, BAD_NEWS];
  const many = Array.from({ length: VOICE_SEARCH_THRESHOLD }, (_, i) => ios(`Voice${i}`)).concat(
    DANIEL,
    BUBBLES,
  );

  it('hides novelty voices by default and counts them', () => {
    const view = voiceListView(short);
    expect(view.shown).toEqual([SAMANTHA, DANIEL]);
    expect(view.noveltyCount).toBe(2);
    expect(view.noMatches).toBe(false);
  });

  it('shows them, in place, when asked', () => {
    expect(voiceListView(short, { showNovelty: true }).shown).toEqual(short);
  });

  it('keeps the chosen voice visible even when it is a novelty voice', () => {
    expect(voiceListView(short, { selected: BAD_NEWS.identifier }).shown).toEqual([
      SAMANTHA,
      DANIEL,
      BAD_NEWS,
    ]);
  });

  it('has no toggle when the phone has no novelty voices', () => {
    expect(voiceListView([SAMANTHA, DANIEL]).noveltyCount).toBe(0);
  });

  it('offers search only past the threshold, and ignores a query below it', () => {
    expect(voiceListView(short).searchable).toBe(false);
    expect(voiceListView(short, { query: 'dan' }).shown).toEqual([SAMANTHA, DANIEL]);
    expect(voiceListView(many).searchable).toBe(true);
  });

  it('searches through the novelty voices too', () => {
    expect(voiceListView(many, { query: 'dan' }).shown).toEqual([DANIEL]);
    expect(voiceListView(many, { query: 'bubb' }).shown).toEqual([BUBBLES]);
  });

  it('says when a search finds nothing', () => {
    const view = voiceListView(many, { query: 'zzz' });
    expect(view.shown).toEqual([]);
    expect(view.noMatches).toBe(true);
  });

  it('treats a blank query as no search', () => {
    expect(voiceListView(many, { query: '  ' }).shown).not.toContain(BUBBLES);
  });
});

describe('labels', () => {
  it('names the toggle row', () => {
    expect(noveltyToggleLabel(1, false)).toBe('Show 1 novelty voice');
    expect(noveltyToggleLabel(17, false)).toBe('Show 17 novelty voices');
    expect(noveltyToggleLabel(17, true)).toBe('Hide novelty voices');
  });

  it('quotes the trimmed query when nothing matches', () => {
    expect(noVoiceMatchText(' zzz ')).toBe('No voice matches “zzz”.');
  });
});
