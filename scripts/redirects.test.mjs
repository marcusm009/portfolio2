import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { checkRedirects } from './redirects.mjs';

it('requires the exact temporary legacy routes and both section spellings', () => {
    const rules = readFileSync('public/_redirects', 'utf8');
    checkRedirects(rules);
    expect(() => checkRedirects(rules.replace('302', '301'))).toThrow();
    expect(() => checkRedirects(rules.replace('/portfolio/contact/', '/*'))).toThrow();
});
