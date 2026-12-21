import { HtmlMesh } from '@babylonjs/addons/htmlMesh/htmlMesh'
import { HtmlMeshRenderer } from '@babylonjs/addons/htmlMesh/htmlMeshRenderer'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import fragment from '../../content/resume.html?raw'
import { screen } from './state'
import { resumeContent,scrollAngle } from './readerState'
import './reader.css'

// The default cover fit replaces setContentSizePx with the entire viewport.
class GlassRenderer extends HtmlMeshRenderer {
  protected override _updateBaseScaleFactor() {}
}

export function createReader(canvas:HTMLCanvasElement,face:Mesh,exit:()=>void) {
  const scene=face.getScene()
  const background=scene.clearColor.clone()
  const renderer=new GlassRenderer(scene,{_containerId:'crt'})
  const layer=document.getElementById('crt_in_scene')!
  layer.style.zIndex='0'
  layer.style.pointerEvents='none'
  canvas.style.zIndex='1'
  const mesh=new HtmlMesh(scene,'crt-glass',{captureOnPointerEnter:false,isCanvasOverlay:false})
  mesh.setEnabled(false)
  mesh.parent=face.parent
  mesh.position.copyFrom(face.position)
  mesh.isPickable=false
  const panel=document.createElement('div')
  panel.className='crt-panel'
  const article=document.createElement('article')
  article.tabIndex=0
  article.setAttribute('aria-label','Marcus Mills résumé')
  article.innerHTML='<h2>Résumé</h2>'+resumeContent(fragment,import.meta.env.BASE_URL)
  const pdf=article.querySelector<HTMLAnchorElement>('a[href$="resume.pdf"]')!
  pdf.target='_blank'
  pdf.rel='noopener'
  article.querySelector('h2')!.after(pdf)
  panel.append(article)
  panel.inert=true
  mesh.setContent(panel,screen.width,screen.height)

  let visible=false,dirty=true,savedTop=0
  let rotation:number|undefined
  // Keep glass taps distinct from link activation, selection and scrollbar drags.
  let tap:{id:number,x:number,y:number,target:Element}|undefined
  const captured=new Map<number,Element>()
  article.ongotpointercapture=e=>{
    if(e.target instanceof Element) captured.set(e.pointerId,e.target)
  }
  article.onpointerdown=e=>{
    tap=undefined
    if(e.button!==0 || !(e.target instanceof Element) || e.target.closest('a') ||
      e.clientX-article.getBoundingClientRect().left>=article.clientWidth) return
    tap={id:e.pointerId,x:e.clientX,y:e.clientY,target:e.target}
  }
  article.onpointermove=e=>{
    if(tap?.id===e.pointerId && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>6) tap=undefined
  }
  article.onpointercancel=article.onlostpointercapture=e=>{
    captured.delete(e.pointerId)
    tap=undefined
  }
  article.onpointerup=e=>{
    if(tap?.id===e.pointerId && tap.target===e.target && window.getSelection()?.isCollapsed) exit()
    tap=undefined
  }
  function scroll() {
    if(!visible) return
    tap=undefined
    const {scrollTop,scrollHeight,clientHeight}=article
    rotation=scrollAngle(scrollTop,scrollHeight,clientHeight)
    panel.classList.toggle('more',scrollHeight-clientHeight-scrollTop>1)
  }
  article.addEventListener('scroll',scroll)
  function invalidate() { dirty=true }
  document.fonts?.ready.then(invalidate)
  function hide() {
    if(!visible) return
    visible=false
    for(const [id,target] of captured) {
      if(target.hasPointerCapture(id)) target.releasePointerCapture(id)
    }
    captured.clear()
    tap=undefined
    savedTop=article.scrollTop
    panel.inert=true
    mesh.setEnabled(false)
    face.setEnabled(true)
    scene.clearColor.copyFrom(background)
    canvas.style.clipPath=''
    canvas.focus({preventScroll:true})
    rotation=undefined
  }

  function show(glass:Vector3[]) {
    if(visible && !dirty) return
    const camera=scene.activeCamera!
    // Focus is square to the glass. Project its full height at the glass depth.
    const depth=glass[0].z-camera.position.z
    const height=canvas.getBoundingClientRect().height*screen.height/(2*depth*Math.tan(camera.fov/2))
    if(!(height>0)) return
    mesh.setContentSizePx(height*screen.width/screen.height,height)
    // Overlap the inner lip, keeping the mask corners within the outer rim.
    mesh.scaling.set(.965,.965,1)
    mesh.setEnabled(true)
    mesh.computeWorldMatrix(true)
    face.setEnabled(false)
    scene.clearColor.set(0,0,0,0)
    panel.inert=false
    const entering=!visible
    visible=true
    dirty=false
    // The renderer attaches and transforms the DOM during onBeforeRender.
    scene.onAfterRenderObservable.addOnce(()=>{
      if(!visible) return
      const rect=canvas.getBoundingClientRect()
      const box=article.getBoundingClientRect()
      // Let native hit testing pass through only the inset reading rectangle.
      const l=box.left-rect.left,t=box.top-rect.top,r=box.right-rect.left,b=box.bottom-rect.top
      canvas.style.clipPath=`path(evenodd, "M0 0 H${rect.width} V${rect.height} H0 Z M${l} ${t} H${r} V${b} H${l} Z")`
      if(entering) {
        article.scrollTop=savedTop
        article.focus({preventScroll:true})
      }
      scroll()
    })
  }

  scene.onDisposeObservable.addOnce(()=>{
    hide()
    article.removeEventListener('scroll',scroll)
    renderer.dispose()
    canvas.style.zIndex=''
  })
  return {show,hide,invalidate,get rotation(){return rotation}}
}
