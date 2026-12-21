import { expect,it,vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { GlassRenderer } from './reader'

it('sizes the in-scene clip and CSS camera to the canvas on mount and resize',()=>{
  const engine=new NullEngine()
  const scene=new Scene(engine)
  const rect={width:1440,height:900}
  vi.spyOn(engine,'getRenderingCanvasClientRect').mockReturnValue(rect as DOMRect)
  vi.spyOn(engine,'getRenderingCanvas').mockReturnValue({style:{}} as HTMLCanvasElement)
  class Div {
    id=''
    style={}
    child?:Div
    appendChild(child:Div) { this.child=child }
    remove() {}
  }
  const layers=new Map<string,Div>()
  vi.stubGlobal('window',{devicePixelRatio:1})
  vi.stubGlobal('document',{
    body:{insertBefore:(layer:Div)=>layers.set(layer.id,layer)},
    getElementById:(id:string)=>layers.get(id),
    createElement:()=>new Div()
  })
  try {
    const renderer=new GlassRenderer(scene)
    expect(layers.get("crt_overlay")!.style).toMatchObject({pointerEvents:"none"})
    const clip=layers.get('crt_in_scene')!.child!
    function checkSize() {
      const size={width:rect.width+'px',height:rect.height+'px'}
      expect(clip.style).toMatchObject(size)
      expect(clip.child!.style).toMatchObject(size)
    }
    checkSize()
    Object.assign(rect,{width:390,height:664})
    engine.onResizeObservable.notifyObservers(engine)
    checkSize()
    renderer.dispose()
  } finally {
    vi.unstubAllGlobals()
    engine.dispose()
  }
})
