const codes = ['UUDDLRLRBA', 'UUDDLRLRXX'];
const inputs = new Map([
    ['arrowup', 'U'], ['arrowdown', 'D'], ['arrowleft', 'L'], ['arrowright', 'R'],
    ['reset', 'X'], ['b', 'B'], ['a', 'A'],
]);

export const initial = { prefix: '', time: 0, matched: false };

export function advance(state: typeof initial, key: string, time: number) {
    const token = inputs.get(key.toLowerCase());
    if (!token) return { ...state, matched: false };
    let prefix = (time - state.time > 3000 ? '' : state.prefix) + token;
    // Retain the longest suffix that can still start the code.
    while (!codes.some(code => code.startsWith(prefix))) prefix = prefix.slice(1);
    const matched = codes.includes(prefix);
    return { prefix: matched ? '' : prefix, time, matched };
}
