import { describe, expect, it } from 'vitest'
import { layout, orbit, fov } from './layout'

describe.each([[1440,900],[390,844]])('archive at %i × %i',(width,height)=>{
    const aspect=width/height
    const plan=layout(aspect)
    const tan=Math.tan(fov/2)
    it('frames the tablets, chest and delivery plaque',()=>{
        const pitch=.219
        function check(x:number,y:number,z:number) {
            const depth=plan.distance + z*Math.cos(pitch)-(y-plan.center)*Math.sin(pitch)
            expect(Math.abs(x)).toBeLessThan(depth*tan*aspect)
            expect(Math.abs((y-plan.center)*Math.cos(pitch)+z*Math.sin(pitch))).toBeLessThan(depth*tan)
        }
        for (const {x,y,z} of plan.tablets)
            for (const s of [-1,1]) for (const t of [-1,1]) check(x+s*.9,y+t*1.35,z-.13)
        for (const side of [-1,1]) check(side*(plan.stacked ? 2.205 : 2.485),0,-2.28)
    })
    it('keeps the entire focused face inside the viewport',()=>{
        const half=(plan.reading-.13)*tan
        expect(half).toBeGreaterThan(1.35)
        expect(half*aspect).toBeGreaterThan(.9)
    })
    it('bounds drag in both directions above the floor',()=>{
        for (const sign of [-1,1]) {
            const pose=orbit(sign*100,sign*100,plan.stacked)
            expect(pose.elevation).toBeGreaterThan(0)
            expect(pose.elevation).toBeLessThan(.4)
            expect(Math.abs(pose.yaw)).toBeLessThan(.4)
        }
    })
})
