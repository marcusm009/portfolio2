export const titles = ['About', 'Projects', 'Résumé', 'Contact']
export const fov = .65

export function layout(aspect: number) {
    const stacked = aspect < .95
    const tablets = titles.map((_, i) => {
        const rear = stacked && i < 2
        return {
            x: ((stacked ? i % 2 : i) - (stacked ? .5 : 1.5)) * 2.26,
            y: rear ? 5.42 : 2.46,
            z: rear ? 2.05 : .85,
        }
    })
    const extent = stacked ? [5.65, 8.7] : [10.9, 6.6]
    return {
        tablets, stacked,
        center: stacked ? 3.25 : 2.04,
        distance: Math.max(extent[0] / aspect, extent[1]) / (2 * Math.tan(fov / 2)),
        reading: Math.max(2.12 / aspect, 3.32) / (2 * Math.tan(fov / 2)),
    }
}

export function orbit(yaw: number, elevation: number, stacked: boolean) {
    const limit = stacked ? .22 : .38
    return {
        yaw: Math.max(-limit, Math.min(limit, yaw)),
        elevation: Math.max(.12, Math.min(stacked ? .29 : .38, elevation)),
    }
}
