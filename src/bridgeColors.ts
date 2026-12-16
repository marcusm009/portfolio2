import type { Network } from './levels';

export const bridgeColors = {
    A: { name: 'teal', hex: '#32D5BA' },
    B: { name: 'amber', hex: '#FFCE42' },
    C: { name: 'violet', hex: '#B389FF' },
} as const satisfies Record<Network, { name: string, hex: string }>;

export function bridgeStatus(id: Network, open: boolean) {
    const { name } = bridgeColors[id];
    return name[0].toUpperCase() + name.slice(1) + ' bridge ' + (open ? 'opened' : 'retracted');
}
