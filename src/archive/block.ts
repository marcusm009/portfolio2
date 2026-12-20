import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'

// Project the edges of six subdivided faces onto a rounded inner core.
// Separate UV islands keep the engraving entirely on the front face.
export function block(scene: Scene, w: number, h: number, d: number, radius: number, engraved = false) {
    const half = [w/2, h/2, d/2]
    const r = Math.min(radius, ...half.map(v => v * .95))
    const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = []
    for (let axis = 0; axis < 3; axis++) {
        const u = (axis+1)%3, v = (axis+2)%3
        for (const sign of [-1, 1]) {
            const steps = (a: number) => [-a, -a+r*.55, -a+r, a-r, a-r*.55, a]
            const base = positions.length/3
            steps(half[v]).forEach((y,j) => steps(half[u]).forEach((x,i) => {
                const p = [0,0,0]
                p[axis] = sign * half[axis]
                p[u] = x
                p[v] = y
                const core = p.map((c,k) => Math.sign(c)*Math.min(Math.abs(c), half[k]-r))
                const n = Vector3.FromArray(p).subtract(Vector3.FromArray(core)).normalize()
                positions.push(...Vector3.FromArray(core).add(n.scale(r)).asArray())
                normals.push(...n.asArray())
                if (engraved && axis === 2 && sign === -1) uvs.push(.5+x/w,.5+y/h)
                else if (engraved) uvs.push(.29+x*.09,.32+y*.07)
                else uvs.push(x*.42, y*.42)
                if (i && j) {
                    const a = base + j*6+i
                    // Babylon's left-handed front faces wind clockwise.
                    if (sign < 0) indices.push(a-7,a-6,a, a-7,a,a-1)
                    else indices.push(a-7,a,a-6, a-7,a-1,a)
                }
            }))
        }
    }
    const data = new VertexData()
    Object.assign(data, { positions, normals, uvs, indices })
    const mesh = new Mesh('masonry', scene)
    data.applyToMesh(mesh)
    return mesh
}
