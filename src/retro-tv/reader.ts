import { HtmlMesh } from '@babylonjs/addons/htmlMesh/htmlMesh'
import { HtmlMeshRenderer } from '@babylonjs/addons/htmlMesh/htmlMeshRenderer'
import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { faces } from '../faces'
import { gallery } from '../projectGallery'
import portfolio from '../portfolio.css?inline'
import { screen } from './state'
import { focusedTransform,ReadingMemory,scrollAngle } from './readerState'
import './reader.css'

export class GlassRenderer extends HtmlMeshRenderer {
  constructor(scene:Scene) {
    // Babylon's _setSize skips the in-scene clip and camera if the empty
    // overlay layer is disabled. Keep both layers for initial layout and resize.
    super(scene,{_containerId:'crt'})
  }

  // The default cover fit replaces setContentSizePx with the entire viewport.
  protected override _updateBaseScaleFactor() {}
}

export function createReader(canvas:HTMLCanvasElement,face:Mesh,exit:()=>void) {
  const scene=face.getScene()
  const background=scene.clearColor.clone()
  const renderer=new GlassRenderer(scene)
  const layer=document.getElementById('crt_in_scene')!
  layer.style.zIndex='0'
  layer.style.pointerEvents='none'
  canvas.style.zIndex='1'
  const mesh=new HtmlMesh(scene,'crt-glass',{captureOnPointerEnter:false,isCanvasOverlay:false})
  mesh.setEnabled(false)
  mesh.parent=face.parent
  mesh.position.copyFrom(face.position)
  mesh.metadata='focus'
  // The canvas still draws the bezel above the depth mask. In focus, let
  // native hit testing reach the article and the surrounding return area.
  layer.onclick=event=>{
    if(event.target instanceof Node && !panel.contains(event.target)) exit()
  }
  const panel=document.createElement('div')
  panel.className='crt-panel'
  function keyboard(enabled:boolean) {
    panel.classList.toggle('keyboard',enabled)
  }
  const article=document.createElement('article')
  article.setAttribute('aria-labelledby','crt-title')
  const styles=document.createElement('style')
  styles.textContent='@scope (.crt-panel) {'+portfolio+'}'
  panel.append(styles,article)
  const memory=new ReadingMemory()
  let tape=-1
  let viewer:ReturnType<typeof gallery>|undefined
  const targets=()=>article.querySelectorAll<HTMLElement>('h1,a,button')
  // Outside taps can move focus to body before the layer receives the click.
  let lastFocus=0
  article.addEventListener('focusin',event=>{
    const index=Array.from(targets()).findIndex(node=>node===event.target)
    if(index>=0) lastFocus=index
  })
  function mount(index:number) {
    viewer?.dialog.remove()
    viewer=undefined
    article.onclick=null
    tape=index
    const template=document.querySelector<HTMLTemplateElement>('#tape-'+faces[index])!
    article.replaceChildren(template.content.cloneNode(true))
    const heading=article.querySelector('h1')!
    heading.id='crt-title'
    const page=document.querySelector('main a[data-tape="'+faces[index]+'"]')!.cloneNode(true) as HTMLAnchorElement
    page.textContent='Open '+heading.textContent+' as a page'
    heading.after(page)
    const pdf=article.querySelector<HTMLAnchorElement>('a[href$="resume.pdf"]')
    if(pdf) {
      pdf.target='_blank'
      pdf.rel='noopener'
      heading.after(pdf,document.createElement('br'))
      for(const sub of article.querySelectorAll('h3')) {
        const title=document.createElement('h2')
        title.textContent=sub.textContent
        sub.replaceWith(title)
      }
    }
    if(faces[index]==='projects') viewer=gallery(article,panel)
  }
  panel.inert=true
  mesh.setContent(panel,screen.width,screen.height)

  let visible=false,dirty=true
  let rotation:number|undefined
  let interactive=false
  function interaction(enabled:boolean) {
    if(interactive===enabled) return
    if(!enabled) {
      viewer?.dismiss()
      memory.save(tape,article.scrollTop,lastFocus)
    }
    interactive=enabled
    canvas.tabIndex=enabled?-1:0
    panel.inert=!enabled
    canvas.style.pointerEvents=enabled?'none':''
    layer.style.pointerEvents=enabled?'auto':'none'
    if(!enabled) {
      layer.classList.remove('reading')
      canvas.focus({preventScroll:true})
    }
  }
  function scroll() {
    if(!visible) return
    const {scrollTop,scrollHeight,clientHeight}=article
    rotation=scrollAngle(scrollTop,scrollHeight,clientHeight)
    panel.classList.toggle('more',scrollHeight-clientHeight-scrollTop>1)
  }
  article.addEventListener('scroll',scroll)
  article.addEventListener('load',scroll,true)
  function invalidate() { dirty=true }
  document.fonts?.ready.then(invalidate)
  function hide() {
    if(!visible) return
    interaction(false)
    visible=false
    mesh.setEnabled(false)
    face.setEnabled(true)
    scene.clearColor.copyFrom(background)
  }

  function show(index:number,enabled:boolean,close:{radius:number,fov:number}) {
    const changed=index!==tape
    if(changed) {
      interaction(false)
      mount(index)
      dirty=true
    }
    if(visible && !dirty && interactive===enabled) return
    const entering=!visible
    const focusArticle=enabled && !interactive
    if(entering || dirty) {
      // Lay out at focused resolution even in overview so orbit never reflows text.
      const height=canvas.clientHeight*screen.height/(2*close.radius*Math.tan(close.fov/2))
      if(!(height>0)) return
      mesh.setContentSizePx(height*screen.width/screen.height,height)
      mesh.scaling.set(.965,.965,1)
      if(entering) {
        mesh.setEnabled(true)
        face.setEnabled(false)
        scene.clearColor.set(0,0,0,0)
      }
      mesh.computeWorldMatrix(true)
      visible=true
      dirty=false
    }
    interaction(enabled)
    // Babylon attaches the element in onBeforeRender.
    scene.onAfterRenderObservable.addOnce(()=>{
      if(!visible) return
      if(interactive) {
        // At rest the glass is parallel to the viewport. Measure Babylon's
        // projection before replacing the perspective chain on this same mesh.
        layer.classList.remove('reading')
        const transform=focusedTransform(panel.getBoundingClientRect(),layer.getBoundingClientRect(),
          parseFloat(panel.style.width),parseFloat(panel.style.height))
        if(transform) {
          layer.style.setProperty('--glass-transform',transform)
          layer.classList.add('reading')
        }
      }
      if(changed || entering || focusArticle) {
        const {top,focus}=memory.get(tape)
        article.scrollTop=top
        if(focusArticle && interactive) (targets()[focus]??targets()[0]).focus({preventScroll:true})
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
  return {show,hide,keyboard,invalidate,closeGallery:()=>viewer?.dismiss(),get rotation(){return interactive ? rotation : undefined}}
}
