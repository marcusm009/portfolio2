import { expect, it } from 'vitest'
import { advance, fov, layout } from './layout'

it.each([[1440,900,4],[390,844,2]])('frames the bay and reading panel at %i × %i', (w,h,columns) => {
    const aspect = w/h
    const frame = layout(aspect)
    expect(frame.columns).toBe(columns)
    const slope = Math.tan(fov/2)
    const half = (frame.reading-.16)*slope
    expect(half).toBeGreaterThan(1.1)
    expect(half*aspect).toBeGreaterThan(.73)

    // Project the outside corners at the initial orbit.
    function visible(x: number, y: number, z: number) {
        x -= frame.center
        y -= frame.height
        const horizontal = x*Math.cos(.21)+z*Math.sin(.21)
        const away = z*Math.cos(.21)-x*Math.sin(.21)
        const vertical = y*Math.sin(1.08)+away*Math.cos(1.08)
        const depth = frame.radius+away*Math.sin(1.08)-y*Math.cos(1.08)
        expect(Math.abs(horizontal)).toBeLessThan(depth*slope*aspect)
        expect(Math.abs(vertical)).toBeLessThan(depth*slope)
    }
    for (const s of [-1,1]) {
        for (let i=0; i<4; i++) {
            const {x,y} = frame.slot(i)
            visible(x+s*.73,y+1.1,-.16)
            visible(x+s*.73,y-1.5,-.41)
            expect(x+.73).toBeLessThan(frame.line-1.28)
        }
        visible(frame.line+s*1.65,4.55,6.59)
        visible(frame.line+s*1.08,3.02,-.9)
    }
})

it('reverses in flight, clamps endpoints and skips motion on request', () => {
    const t = advance(0,1,.3,false)
    expect(t).toBeCloseTo(.465)
    expect(advance(t,0,.1,false)).toBeLessThan(t)
    expect(advance(t,0,1,false)).toBe(0)
    expect(advance(t,1,1,false)).toBe(1)
    expect(advance(t,1,0,true)).toBe(1)
})
