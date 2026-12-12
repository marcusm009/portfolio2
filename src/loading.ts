export type State = 'loading' | 'ready' | 'lost' | 'fallback';
export function transition(state: State, event: 'frame' | 'lost' | 'timeout' | 'error'): State {
    if (state === 'fallback' || event === 'error') return 'fallback';
    if (event === 'timeout') return state === 'lost' ? 'fallback' : state;
    return event === 'frame' ? 'ready' : 'lost';
}
