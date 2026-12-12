import { expect, it } from 'vitest';
import { legacyTarget } from './legacy';

it('replaces the old fragment and restores separators once', () => {
    const incoming = new URL('https://example.org/?/projects&a=b~and~c=d#part');
    expect('/' + legacyTarget(incoming.search)).toBe('/?a=b&c=d#projects');
    expect(legacyTarget('?/contact/&a=%26')).toBe('?a=%26#contact');
    expect(legacyTarget('?/about')).toBe('#about');
});

it.each(['?//evil.test', '?/about/../projects', '?/resume', '?/contact%2F', '?x=1'])(
    'ignores %s', search => expect(legacyTarget(search)).toBeUndefined());
