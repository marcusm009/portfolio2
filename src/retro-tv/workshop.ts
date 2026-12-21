import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import type { Scene } from '@babylonjs/core/scene'

export type XYZ = [number,number,number]
type Finish = StandardMaterial
export const color = Color3.FromHexString

export function workshop(scene: Scene) {
  function finish(name:string, hex:string, shine = .1) {
    const m = new StandardMaterial(name, scene)
    m.maxSimultaneousLights=5
    m.diffuseColor = color(hex)
    m.specularColor = Color3.White().scale(shine)
    m.specularPower = 42
    return m
  }

  function print(name:string, width:number, height:number) {
    const texture = new DynamicTexture(name,{width,height},scene,true)
    const ctx = texture.getContext() as CanvasRenderingContext2D
    return {texture,ctx}
  }

  function surface(name:string, hex:string, kind:'grain'|'brush'|'paper') {
    const m = finish(name,hex,kind==='brush' ? .75 : .12)
    const {texture,ctx} = print(name,1024,512)
    const pixels = ctx.createImageData(1024,512)
    for(let y=0;y<512;y++) {
      const streak = Math.random()*24
      for(let x=0;x<1024;x++) {
        const t = y + 6*Math.sin(x*.009+y*.035) + 2*Math.sin(x*.02-y*.067)
        const grain = 25*Math.sin(t*.34+Math.sin(t*.14)*3)+13*Math.sin(t*1.6)+7*Math.sin(t*3)
        const v = 218 + Math.random()*26 - (kind==='grain' ? 21+grain : kind==='brush' ? streak : 0)
        const i = (y*1024+x)*4
        pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v
        pixels.data[i+3]=255
      }
    }
    ctx.putImageData(pixels,0,0)
    texture.update()
    m.diffuseTexture=texture
    return m
  }

  function geometry(parent:TransformNode|null) {
    function place(mesh:Mesh, m:Finish, at:XYZ) {
      mesh.position.set(...at)
      mesh.parent=parent
      mesh.material=m
      mesh.receiveShadows=true
      return mesh
    }
    function box(m:Finish, at:XYZ, [width,height,depth]:XYZ) {
      return place(CreateBox(m.name,{width,height,depth},scene),m,at)
    }
    function plane(m:Finish, at:XYZ, width:number,height:number) {
      return place(CreatePlane(m.name,{width,height},scene),m,at)
    }
    function rod(m:Finish, from:XYZ, to:XYZ, diameterBottom:number, diameterTop=diameterBottom) {
      const a=new Vector3(...from), b=new Vector3(...to)
      const axis=b.subtract(a)
      const mesh=CreateCylinder(m.name,{height:axis.length(),diameterBottom,diameterTop,tessellation:40},scene)
      mesh.rotationQuaternion=Quaternion.FromUnitVectorsToRef(Vector3.Up(),axis.normalize(),new Quaternion())
      return place(mesh,m,a.add(b).scale(.5).asArray() as XYZ)
    }

    // Loft rounded rectangles from back to front. An open final ring forms a socket.
    function loft(m:Finish, at:XYZ, rings:[number,number,number,number][], cap=true) {
      const positions:number[]=[], indices:number[]=[], uvs:number[]=[]
      const [width,height]=rings[0]
      const count=44
      rings.forEach(([w,h,r,z],layer)=>{
        for(let i=0;i<count;i++) {
          const corner=Math.floor(i/11)
          const angle=(corner+i%11/10)*Math.PI/2
          const x=(corner===0||corner===3 ? 1:-1)*(w/2-r)+r*Math.cos(angle)
          const y=(corner<2 ? 1:-1)*(h/2-r)+r*Math.sin(angle)
          positions.push(x,y,z)
          uvs.push(.5+x/width+z*.09,.5+y/height+z*.17)
          const a=layer*count+i, b=layer*count+(i+1)%count
          if(layer) indices.push(a-count,b-count,a, a,b-count,b)
          if(i>0 && i<count-1) {
            if(!layer) indices.push(0,i+1,i)
            if(cap && layer===rings.length-1) indices.push(layer*count,a,b)
          }
        }
      })
      const mesh=new Mesh(m.name,scene)
      const data=new VertexData()
      data.positions=positions
      data.indices=indices
      data.uvs=uvs
      data.normals=[]
      VertexData.ComputeNormals(positions,indices,data.normals)
      data.applyToMesh(mesh)
      return place(mesh,m,at)
    }
    function rounded(m:Finish, at:XYZ,[w,h,d]:XYZ,r:number) {
      const b=Math.min(r*.4,d*.35)
      return loft(m,at,[
        [w-2*b,h-2*b,r-b,d/2],[w,h,r,d/2-b],[w,h,r,-d/2+b],
        [w-.5*b,h-.5*b,r-.25*b,-d/2+.3*b],[w-2*b,h-2*b,r-b,-d/2],
      ])
    }
    function label(text:string,at:XYZ,w:number,h:number,bg:string,ink:string) {
      const m=finish(text,'#ffffff')
      const {texture,ctx}=print(text,512,Math.round(512*h/w))
      ctx.fillStyle=bg
      ctx.fillRect(0,0,512,ctx.canvas.height)
      ctx.font='bold '+Math.round(ctx.canvas.height*.72)+'px monospace'
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      ctx.fillStyle=ink
      ctx.fillText(text,256,ctx.canvas.height*.52,476)
      texture.update()
      m.diffuseTexture=texture
      return plane(m,at,w,h)
    }
    return {box,plane,rod,loft,rounded,label}
  }
  function group(name:string) {
    const root=new TransformNode(name,scene)
    return {root,...geometry(root)}
  }
  return {finish,print,surface,group,...geometry(null),
    walnut:surface('walnut','#bc6437','grain'), brass:surface('brass','#ffca78','brush'),
    steel:surface('nickel','#dedbd0','brush'), black:finish('bakelite','#211c1b',.26),
    red:finish('vermilion','#d23721',.3), kraft:surface('kraft','#efb875','paper')}
}
export type Workshop=ReturnType<typeof workshop>
