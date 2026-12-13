export function slide(index: number, step: -1 | 1, count: number) {
    return (index + step + count) % count;
}
