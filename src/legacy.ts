// The old SPA encoded the route as the first query field.
export function legacyTarget(search: string) {
    const match = /^\?\/(about|projects|contact)\/?(?:&([^#]*))?$/.exec(search);
    if (!match) return;
    const query = match[2]?.replace(/~and~/g, '&');
    return (query ? '?' + query : '') + '#' + match[1];
}
