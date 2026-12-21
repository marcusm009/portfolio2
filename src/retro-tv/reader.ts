import { Matrix,Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import fragment from '../../content/resume.html?raw'
import { resumeContent,scrollAngle } from './readerState'
import './reader.css'

export function createReader(canvas:HTMLCanvasElement,face:Mesh) {
  const scene=face.getScene()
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
  panel.hidden=true
  canvas.after(panel)

  let dirty=true,savedTop=0
  let rotation:number|undefined
  function scroll() {
    if(panel.hidden) return
    const {scrollTop,scrollHeight,clientHeight}=article
    rotation=scrollAngle(scrollTop,scrollHeight,clientHeight)
    panel.classList.toggle('more',scrollHeight-clientHeight-scrollTop>1)
  }
  article.addEventListener('scroll',scroll)
  function invalidate() { dirty=true }
  document.fonts?.ready.then(invalidate)
  function hide() {
    if(panel.hidden) return
    savedTop=article.scrollTop
    panel.hidden=true
    face.setEnabled(true)
    canvas.focus({preventScroll:true})
    rotation=undefined
  }

  function show(glass:Vector3[]) {
    if(!panel.hidden && !dirty) return
    dirty=false
    face.setEnabled(false)
    // Use the final camera matrices and CSS pixels, independent of render resolution.
    scene.onAfterRenderObservable.addOnce(()=>{
      const rect=canvas.getBoundingClientRect()
      const viewport=scene.activeCamera!.viewport.toGlobal(rect.width,rect.height)
      const project=(point:Vector3)=>Vector3.Project(point,Matrix.IdentityReadOnly,scene.getTransformMatrix(),viewport)
      const lowerLeft=project(glass[0]),upperRight=project(glass[glass.length-1])
      const width=upperRight.x-lowerLeft.x,height=lowerLeft.y-upperRight.y
      // Inset inside the curved bezel and leave the brass RETURN exposed.
      Object.assign(panel.style,{
        left:rect.left+lowerLeft.x+width*.025+'px',
        top:rect.top+upperRight.y+height*.03+'px',
        width:width*.95+'px',
        height:height*.94+'px',
      })
      if(panel.hidden) {
        panel.hidden=false
        article.scrollTop=savedTop
        article.focus({preventScroll:true})
      }
      scroll()
    })
  }

  scene.onDisposeObservable.addOnce(()=>{
    hide()
    article.removeEventListener('scroll',scroll)
    panel.remove()
  })
  return {show,hide,invalidate,get visible(){return !panel.hidden},get rotation(){return rotation}}
}
