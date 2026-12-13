export type Headroom = { hidden: boolean; anchor: number };

// Track the last turning point so slow swipes count and small reversals don't.
// Wait until the article has filled the space behind the entire header.
export function headroom(state: Headroom, scroll: number, height: number): Headroom {
    const top = Math.max(0, scroll);
    if (state.hidden) {
        if (top <= height || state.anchor - top >= 8) return { hidden: false, anchor: top };
        return { hidden: true, anchor: Math.max(state.anchor, top) };
    }
    if (top >= height + 24 && top - state.anchor >= 24) return { hidden: true, anchor: top };
    return { hidden: false, anchor: Math.min(state.anchor, top) };
}
