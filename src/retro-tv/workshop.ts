import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { SphericalPolynomial } from '@babylonjs/core/Maths/sphericalPolynomial'
import '@babylonjs/core/Materials/Textures/baseTexture.polynomial'
import '@babylonjs/core/Meshes/instancedMesh'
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
type Finish = StandardMaterial | PBRMaterial
export const color = Color3.FromHexString

// Merge in parent-local coordinates so moving pivots retain their own origin.
export function batch(parts:Mesh[]) {
  const parent=parts[0].parent
  for(const mesh of parts) mesh.parent=null
  const merged=Mesh.MergeMeshes(parts,true)!
  merged.parent=parent
  merged.receiveShadows=true
  return merged
}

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

  // A low frequency room probe. NullEngine has no cube upload path.
  if(scene.getEngine().getRenderingCanvas() && !scene.environmentTexture) {
    const faces=['#b88561','#ffbf88','#92899b','#573628','#c67b61','#968787'].map(tone=>{
      const pixels=new Uint8Array(32*32*4)
      const tint=color(tone)
      for(let i=0;i<1024;i++) {
        const x=i%32,y=i>>5
        const light=85+85*Math.sin(Math.PI*y/32)+(x>8 && x<19 && y>6 && y<21?82:0)
        pixels.set([light*tint.r,light*tint.g,light*tint.b,255],4*i)
      }
      return pixels
    })
    const probe=new RawCubeTexture(scene,faces,32,5,0,true)
    probe.gammaSpace=true
    // Constant diffuse irradiance avoids a GPU readback at startup.
    const sky=new SphericalPolynomial()
    for(const axis of [sky.xx,sky.yy,sky.zz]) axis.set(.24,.19,.17)
    probe.sphericalPolynomial=sky
    scene.environmentTexture=probe
  }

  function pbr(name:string,hex:string,roughness:number,metallic=0) {
    const m=new PBRMaterial(name,scene)
    m.albedoColor=color(hex).toLinearSpace()
    m.roughness=roughness
    m.metallic=metallic
    m.maxSimultaneousLights=5
    return m
  }

  type Pattern='grain'|'brush'|'paper'|'weave'|'board'|'resin'
  const maps=new Map<Pattern,RawTexture[]>()
  function surface(name:string,hex:string,kind:Pattern,roughness?:number) {
    const rough={grain:.51,brush:.41,paper:.85,weave:.96,board:.79,resin:.62}
    const m=pbr(name,hex,roughness??rough[kind],kind==='brush'?.67:0)
    if(!maps.has(kind)) {
      const size=512
      const tone=new Uint8Array(size*size*4),orm=new Uint8Array(tone.length)
      for(let y=0;y<size;y++) {
        const streak=Math.random()*24
        for(let x=0;x<size;x++) {
          const t=kind==='grain'?y+5*Math.sin(x*.017+y*.035)+2*Math.sin(x*.04-y*.067):0
          const grain=kind==='grain'?18*Math.sin(t*.34+Math.sin(t*.14)*3)+10*Math.sin(t*1.6):0
          const edge=Math.min(x,y,size-1-x,size-1-y)
          const noise=Math.random()
          const relief=kind==='grain'?30+grain:kind==='brush'?streak:
            kind==='weave'?18+9*Math.cos(x*Math.PI/2)+8*Math.sin(y*Math.PI/2):
            kind==='board'?(edge<4*noise?0:40):kind==='resin'?10+8*Math.cos(x*Math.PI/3):5
          const v=Math.max(0,255-relief-noise*12)
          const i=4*(y*size+x)
          tone.set([v,v,v,255],i)
          orm.set([255,Math.min(255,218+relief*.5+noise*22),255,255],i)
        }
      }
      maps.set(kind,[tone,orm].map(data=>RawTexture.CreateRGBATexture(data,size,size,scene)))
    }
    const [albedo,orm]=maps.get(kind)!
    m.albedoTexture=albedo
    m.metallicTexture=orm
    m.useRoughnessFromMetallicTextureAlpha=false
    m.useRoughnessFromMetallicTextureGreen=true
    return m
  }

  const casters:AbstractMesh[]=[]
  function cast(mesh:AbstractMesh) {
    casters.push(mesh)
    return mesh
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
          // Use common cabinet coordinates across adjoining veneer panels.
          if(m===walnut) uvs.push(.5+(x+at[0])/5.6,.5+(y+at[1]+z)/3.7)
          else uvs.push(.5+x/width+z*.09,.5+y/height+z*.17)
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
  const walnut=surface('walnut','#bc6437','grain')
  return {finish,pbr,cast,casters,print,surface,group,...geometry(null),
    walnut, brass:surface('brass','#ffca78','brush'),
    steel:surface('nickel','#dedbd0','brush'), black:finish('bakelite','#211c1b',.26),
    red:finish('vermilion','#d23721',.3), kraft:surface('kraft','#efb875','paper')}
}
export type Workshop=ReturnType<typeof workshop>
