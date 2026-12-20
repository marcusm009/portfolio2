export const titles = ['ABOUT', 'PROJECTS', 'RÉSUMÉ', 'CONTACT']
export const fov = .72
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))

export function layout(aspect: number) {
    const compact = aspect < 1
    const columns = compact ? 2 : 4
    const line = compact ? 1.75 : 3.25
    const rack = line - 1.55 - columns * .82
    const slope = Math.tan(fov / 2)
    return {
        line, rack, columns,
        center: compact ? .35 : .25,
        height: compact ? 2.55 : 2.65,
        radius: Math.max(compact ? 4.7 : 4.25, (compact ? 3.85 : 5.8) / aspect) / slope,
        reading: .11 + Math.max(1.36, .89 / aspect) / slope,
        slot(i: number) {
            return {
                x: rack + (i % columns - (columns - 1) / 2) * 1.64,
                y: 2.02 + (compact && i < 2 ? 2.68 : 0),
            }
        },
    }
}

export function advance(current: number, goal: number, dt: number, reduced: boolean) {
    return reduced ? goal : current + clamp(goal - current, -dt * 1.55, dt * 1.55)
}
