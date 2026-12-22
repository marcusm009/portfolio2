import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { reels, screen } from './state'
import { batch,type Workshop } from './workshop'

export type Signal=number|'static'|'blank'

function receiver(w:Workshop,plane:Workshop['plane']) {
  const glass=w.finish('CRT.Screen','#000000',0)
  const {texture,ctx}=w.print('phosphor',1024,768)
  glass.disableLighting=true
  glass.emissiveTexture=texture
  const {x,y,z,width,height}=screen
  const face=plane(glass,[x,y,z],width,height)
  face.metadata='focus'

  let previous:Signal|undefined
  function broadcast(index:Signal) {
    if(index===previous) return
    previous=index
    if(index==='static') {
      // Retain the outgoing field under a displaced horizontal tracking band.
      ctx.fillStyle='rgba(3,12,18,.55)'
      ctx.fillRect(0,0,1024,768)
      ctx.drawImage?.(ctx.canvas,0,391,989,38,35,391,989,38)
      ctx.fillStyle='rgba(188,223,219,.18)'
      for(let i=0;i<60;i++) ctx.fillRect(Math.random()*700,392+Math.random()*37,Math.random()*324,1)
      texture.update()
      return
    }
    const reel=typeof index==='number'?reels[index]:undefined
    ctx.fillStyle='#09171d'
    ctx.fillRect(0,0,1024,768)
    if(reel) {
      const bars=['#ddd9be','#e7c447','#42baba','#68a467','#ad5881','#c4513e','#424a89']
      bars.forEach((color,i)=>{
        ctx.fillStyle=color
        ctx.fillRect(92+i*120,115,120,322)
        ctx.fillStyle=bars[bars.length-1-i]
        ctx.fillRect(92+i*120,437,120,46)
      })
      ctx.fillStyle=reel.stripe
      ctx.fillRect(92,522,840,6)
      ctx.shadowColor=reel.stripe
      ctx.shadowBlur=9
      ctx.font='bold 49px monospace'
      ctx.fillStyle='#ffedc7'
      ctx.fillText('VHS  /  '+reel.number+' · '+reel.title,96,616)
    }
    ctx.shadowBlur=0
    ctx.fillStyle='rgba(0,0,0,.17)'
    for(let y=0;y<768;y+=4) ctx.fillRect(0,y,1024,1)
    const sheen=ctx.createLinearGradient(0,0,140,450)
    sheen.addColorStop(0,'#fff3')
    sheen.addColorStop(.72,'#fff0')
    ctx.fillStyle=sheen
    ctx.fillRect(0,0,1024,768)
    texture.update()
  }
  broadcast(0)
  return {face,glass,broadcast,phosphor:texture}
}

export function television(w:Workshop) {
  const {walnut,black,brass,steel}=w
  const {root,rounded,box,rod,label,loft,plane}=w.group('receiver')
  w.cast(rounded(walnut,[0,2.35,0],[5.6,3.7,2.2],.24))
  rounded(black,[0,2.35,-1.1],[5.39,3.49,.05],.19)
  rounded(brass,[0,2.35,-1.14],[5.33,3.43,.06],.18)
  rounded(walnut,[0,2.35,-1.18],[5.25,3.35,.06],.15)
  rounded(steel,[-.57,2.35,-1.24],[4.09,3.22,.12],.42)
  const bezel=w.pbr('smoked glass edge','#17252b',.19,.18)
  loft(bezel,[-.57,2.35,0],[
    [4.04,3.18,.43,-1.29],[4.04,3.18,.43,-1.39],[3.98,3.12,.43,-1.445],
    [3.8,2.87,.49,-1.45],[3.68,2.75,.51,-1.315]
  ],false)
  const crt=receiver(w,plane)
  const back=rounded(brass,[-.57,.888,-1.46],[.57,.155,.071],.03)
  const legend=label('RETURN',[-.57,.888,-1.498],.5,.124,'#ffca78','#211c1b')
  back.metadata=legend.metadata='Escape'
  for(const s of [-1,1]) {
    for(const z of [-.66,.66]) {
      w.cast(rounded(black,[s*2.14,.46,z],[.54,.12,.42],.04))
      rounded(black,[s*2.14,.401,z],[.58,.004,.46],.06)
    }
    for(let i=0;i<12;i++) box(black,[s*2.801,3.05,.085*i-.25],[.012,1,.04])
    box(black,[s*2.8,2.35,.87],[.009,3.26,.018])
  }

  rod(black,[0,4.18,0],[0,4.34,0],.92,.66)
  rod(brass,[0,4.32,0],[0,4.41,0],.68,.58)
  for(const s of [-1,1]) {
    const tip=s===1?1.48:1.85
    rod(steel,[s*.1,4.37,0],[s*tip*.6,5.42,.07],.068)
    rod(steel,[s*tip*.6,5.42,.07],[s*tip,6.17,.12],.037)
    rod(brass,[s*tip*.58,5.38,.067],[s*tip*.62,5.46,.073],.084)
    const ball=CreateSphere('aerial tip',{diameter:.108},black.getScene())
    ball.position.set(s*tip,6.17,.12)
    ball.parent=root
    ball.material=black
  }

  const x=2.04
  const enamel=w.finish('espresso','#382c25')
  rounded(brass,[x,2.35,-1.24],[1.04,3.22,.1],.095)
  rounded(enamel,[x,2.35,-1.3],[.98,3.16,.055],.07)
  function dial(y:number,name:string) {
    const hub=new TransformNode(name,black.getScene())
    hub.parent=root
    hub.position.set(x,y,-1.33)
    label(name,[x,y+.407,-1.335],.77,.132,'#382c25','#ffe1a4')
    const parts=[
      rod(brass,[x,y,-1.32],[x,y,-1.38],.67),
      rod(black,[x,y,-1.38],[x,y,-1.56],.59),
      rod(steel,[x,y,-1.56],[x,y,-1.59],.48,.44),
    ]
    const ridges=[]
    for(let i=0;i<32;i++) {
      const a=i*Math.PI/16
      const ridge=box(black,[.294*Math.cos(a),.294*Math.sin(a),-.135],[.028,.025,.16])
      ridge.rotation.z=a
      ridge.parent=hub
      ridges.push(ridge)
    }
    batch(ridges)
    box(black,[0,.14,-.267],[.042,.165,.015]).parent=hub
    for(const mesh of parts) mesh.setParent(hub)
    for(const mesh of hub.getChildMeshes()) mesh.metadata=name==='CHANNEL'?'channel':'volume'
    return hub
  }
  const knob=dial(3.41,'CHANNEL')
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2+Math.PI/4
    label(String(i+1),[x+.39*Math.sin(a),3.41+.39*Math.cos(a),-1.336],.126,.123,'#382c25','#ffe1a4').metadata='channel'
  }
  const volume=dial(2.54,'VOLUME')
  volume.rotation.z=.8
  const muted=label('MUTE',[x,2.54,-1.607],.37,.126,'#291c15','#ffb771')
  muted.metadata='volume'
  muted.setEnabled(false)
  const lamp=w.finish('pilot','#ff6314')
  rod(brass,[x-.31,2,-1.33],[x-.31,2,-1.39],.175)
  const lens=rod(lamp,[x-.31,2,-1.39],[x-.31,2,-1.425],.14,.11)
  const buttons=[]
  for(const s of [-1,1]) {
    const at=x+.137+s*.149
    const action=s<0?'ArrowLeft':'ArrowRight'
    const button=rounded(steel,[at,2,-1.41],[.256,.19,.16],.04)
    button.metadata=action
    buttons.push(button)
    label(s<0?'−':'+',[at,2,-1.492],.16,.136,'#dedbd0','#171111').metadata=action
  }
  rounded(black,[x,1.34,-1.35],[.83,.89,.06],.07)
  for(let i=0;i<11;i++) rounded(brass,[x,.98+i*.072,-1.39],[.775,.033,.043],.014)
  return {...crt,root,knob,volume,muted,lamp,lens,buttons,back,bezel}
}
