import assert from 'node:assert/strict';

export function checkRedirects(source) {
    const routes = new Map();
    for (const line of source.trim().split(/\r?\n/)) {
        const [from, to, status, extra] = line.trim().split(/\s+/);
        assert.ok(!extra && status === '302' && !routes.has(from), line);
        routes.set(from, to);
    }
    const expected = new Map([
        ['/portfolio', '/'], ['/portfolio/', '/'], ['/portfolio/index.html', '/'],
        ['/portfolio/robots.txt', '/robots.txt'],
        ['/portfolio/images/favicon/favicon.ico', '/favicon.png'],
    ]);
    for (const face of ['about', 'projects', 'contact']) {
        for (const slash of ['', '/']) expected.set('/portfolio/' + face + slash, '/#' + face);
    }
    assert.deepEqual(routes, expected);
}
