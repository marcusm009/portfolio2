const directions = 'UUDDLRLR';
const code = directions + 'BA';
export const timeout = 3000;
const inputs = new Map([
    ['arrowup', 'U'], ['arrowdown', 'D'], ['arrowleft', 'L'], ['arrowright', 'R'],
    ['b', 'B'], ['a', 'A'],
]);

export const initial = { prefix: '', time: 0, matched: false, armed: false };

export function advance(state: typeof initial, key: string, time: number) {
    const token = inputs.get(key.toLowerCase());
    if (state.armed && token !== code[state.prefix.length]) return initial;
    if (!token) return { ...state, matched: false };
    let prefix = (time - state.time > timeout ? '' : state.prefix) + token;
    // Retain the longest suffix that can still start the code.
    while (!code.startsWith(prefix)) prefix = prefix.slice(1);
    const matched = prefix === code;
    return { prefix: matched ? '' : prefix, time, matched, armed: !matched && prefix.length >= directions.length };
}
