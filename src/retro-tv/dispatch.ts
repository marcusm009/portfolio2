import { benchFront,riser,sleeve,deckFloor,feltTop } from './state'
import { color,type Workshop } from './workshop'

export function dispatch(w:Workshop) {
  const {box,rounded,rod,brass,black,walnut}=w
  const iron=w.finish('painted iron','#234144',.22)
  const oak=w.surface('cherry heartwood','#a65d40','grain')
  const cherry=w.surface('cherry','#79422f','grain')
  bedroom(w,cherry,oak)

  for(let i=0;i<12;i++) {
    box(oak,[0,-.15,benchFront+.34+i*.68],[14,.3,.674])
  }
  box(cherry,[0,-1.75,benchFront+1.6],[13.9,2.9,3])
  rounded(oak,[0,-.34,benchFront+.1],[13.96,.1,.19],.04)
  let pull:ReturnType<typeof rod>|undefined
  for(const x of [-4.58,0,4.58]) for(let row=0;row<3;row++) {
    const y=-.85-row*.92
    rounded(oak,[x,y,benchFront+.14],[4.5,.84,.16],.06)
    rounded(cherry,[x,y,benchFront+.055],[4.16,.58,.04],.04)
    for(const dx of [-1.35,1.35]) {
      if(pull) pull.createInstance("drawer pull").position.set(x+dx,y,benchFront-.01)
      else pull=rod(brass,[x+dx,y,benchFront+.04],[x+dx,y,benchFront-.06],.09,.17)
    }
  }

  // Open walnut equipment riser.
  const base=w.group('deck station')
  const {width,height,depth}=riser
  w.cast(base.box(walnut,[0,.06,0],[width,.12,depth]))
  base.box(black,[0,height/2,depth/2-.06],[width-.36,height-.28,.12])
  base.box(iron,[0,deckFloor-.005,0],[width-.36,.01,depth-.24])
  w.cast(base.rounded(walnut,[0,height-.08,0],[width,.16,depth],.055))
  base.box(brass,[0,height-.09,-depth/2],[width-.1,.018,.008])
  for(const sign of [-1,1]) {
    w.cast(base.rounded(walnut,[sign*(width/2-.09),(height-.16)/2,.04],[.18,height-.16,depth-.16],.035))
  }

  // A brass-bound felt inset extends just past the case.
  // Keep the worktop clear from its leading edge to the apron.
  const pad=w.group('case station')
  const felt=w.finish('bottle green felt','#244443',0)
  pad.box(brass,[0,0,0],[sleeve.width+.14,.014,sleeve.depth+.14])
  pad.box(felt,[0,feltTop-.006,0],[sleeve.width+.1,.012,sleeve.depth+.1])

  const task=w.group('bedside lamp')
  const ceramic=w.pbr('oxblood glaze','#a04738',.24)
  const shade=w.surface('linen','#eab277','weave')
  shade.emissiveColor=color('#955022').toLinearSpace()
  const bulb=w.finish('opal glass','#fff2bc')
  bulb.emissiveColor=color('#ffc16b')
  const x=3.38,z=1.15
  task.rod(cherry,[x,0,z],[x,.14,z],1.14,1.04)
  task.rod(brass,[x,.14,z],[x,.2,z],.96)
  w.cast(task.rod(ceramic,[x,.2,z],[x,.78,z],.7,1))
  w.cast(task.rod(ceramic,[x,.78,z],[x,1.52,z],1,.38))
  task.rod(brass,[x,1.52,z],[x,2.27,z],.19)
  w.cast(task.rod(shade,[x,2.1,z],[x,3.53,z],2.14,1.22))
  task.rod(cherry,[x,3.51,z],[x,3.56,z],1.26)
  task.rod(brass,[x,2.07,z],[x,2.12,z],2.18)
  const diffuser=task.rod(bulb,[x,2.05,z],[x,2.08,z],2.04)
  task.rod(brass,[x+.62,1.57,z],[x+.62,2.06,z],.024)
  task.rod(cherry,[x+.62,1.46,z],[x+.62,1.59,z],.1,.06)
  return {base:base.root,pad:pad.root,task:task.root,diffuser}
}

type Wood=Workshop['walnut']

function bedroom(w:Workshop,cherry:Wood,oak:Wood) {
  const {box,rounded,rod,finish}=w
  const plaster=finish('rose clay plaster','#ac7963',0)
  const cream=w.surface('unbleached cotton','#e6c999','weave')
  const denim=w.surface('denim quilt','#404866','weave')
  const rust=w.surface('brick stripe','#a34938','weave')
  const honey=w.surface('ochre','#cb893f','weave')
  box(plaster,[0,3,8],[60,36,.4])
  box(oak,[0,-3.45,0],[60,.2,40])
  box(cherry,[0,-.6,7.72],[60,5.5,.15])
  for(let i=-12;i<=12;i++) box(oak,[i*1.35,-.6,7.6],[.09,5.5,.1])
  box(oak,[0,2.15,7.58],[60,.17,.32])
  box(oak,[0,-3.12,7.55],[60,.46,.36])

  // Twin bed against the left wall end, with a folded striped throw.
  box(cherry,[-7.6,-1.45,5.49],[7.4,3.8,3.85])
  rounded(oak,[-10.96,1.25,5.5],[3.92,3.9,.25],.21).rotation.y=Math.PI/2
  rounded(cream,[-7.55,.78,5.48],[7.17,.85,3.84],.32)
  rounded(denim,[-6.63,.75,5.4],[5.55,1.14,3.86],.28)
  for(const [dx,width,m] of [[0,.92,rust],[-.34,.06,cream],[.34,.06,cream],[0,.13,honey]] as const) {
    rounded(m,[-5+dx,.75,5.4],[width,1.17+(m===rust?0:.02),3.89+(m===rust?0:.02)],.025)
  }
  for(const z of [4.54,6.35]) {
    rounded(cream,[-9.95,1.68,z],[1.96,.77,1.78],.36).rotation.z=-.42
  }
  rounded(rust,[-8.99,1.67,5.25],[1.25,1.15,1.38],.26).rotation.z=-.22

  // Sunset seen through partially open wooden blinds.
  const cx=-6.65
  box(cherry,[cx,5.87,7.61],[6.65,6.58,.3])
  const sky=['#ed8955','#dc785e','#b56667','#915b73','#695473','#514c70','#414366','#35385a']
  sky.forEach((tone,i)=>{
    const band=finish('afterglow',tone,0)
    band.emissiveColor=color(tone).scale(.59)
    box(band,[cx,3.245+i*.75,7.42],[6,.751,.05])
  })
  const dusk=finish('distant rooftops','#393347',0)
  for(let i=0;i<15;i++) {
    const h=.38+(i*7%11)*.075
    box(dusk,[cx-2.8+i*.4,2.87+h/2,7.33],[.402,h,.08])
  }
  for(const dx of [-3.08,0,3.08]) box(oak,[cx+dx,5.87,7.26],[.17,6.2,.22])
  box(oak,[cx,2.77,7.13],[6.9,.2,.86])
  const slat=box(oak,[cx,8.79,7.03],[6.17,.066,.36])
  slat.rotation.x=-.41
  for(let i=1;i<13;i++) slat.createInstance('blind').position.y-=i*.43
  for(const dx of [-2.37,2.37]) rod(cream,[cx+dx,3.58,6.88],[cx+dx,8.98,6.88],.033)

  // Framed synth-pop sleeve with a setting sun and horizontal cutouts.
  box(cherry,[1.33,6.44,7.64],[3.36,3.36,.21])
  box(cream,[1.33,6.44,7.51],[3.16,3.16,.06])
  box(denim,[1.33,6.44,7.46],[2.85,2.85,.05])
  rod(honey,[1.33,6.64,7.42],[1.33,6.64,7.39],1.94)
  for(let i=0;i<5;i++) box(denim,[1.33,6.52-i*.18,7.37],[2.1,.035+i*.026,.02])
  w.label('N I G H T   F M',[1.33,5.43,7.39],2.39,.32,'#404866','#e6c999')

  // Pine bookcase with clothbound spines and a stack of cassette cases.
  const back=finish('shelf interior','#442b2b',0)
  box(back,[5.65,1.57,7.31],[4.62,9.84,.15])
  for(const x of [3.34,7.96]) box(cherry,[x,1.57,6.43],[.2,9.84,1.91])
  for(let i=0;i<=5;i++) box(oak,[5.65,-3.25+i*1.94,6.4],[4.86,.16,2])
  const covers=[denim,rust,cream,back,honey,cherry]
  for(let row=0;row<4;row++) {
    const y=-1.23+row*1.94
    let x=3.49
    for(let i=0;i<(row===2?6:11);i++) {
      const width=.21+((i+row)*5%7)*.035
      const h=1.06+((i*3+row)%8)*.085
      const z=5.67+(i%3)*.055
      box(covers[(i+row*2)%6],[x+width/2,y+h/2,z+.6],[width,h,1.2])
      if(i%3!==0) box(honey,[x+width/2,y+h-.26,z-.01],[width*.76,.052,.025])
      x+=width+.014
    }
  }
  for(let i=0;i<5;i++) {
    const tape=w.group('mixtape')
    tape.root.position.set(6.71,2.75+i*.205,6.19)
    tape.root.rotation.y=.09*Math.sin(i*4)
    tape.box(w.black,[0,0,0],[1.52,.2,1])
    tape.box(cream,[0,0,-.51],[1.32,.13,.025])
    tape.box(i%2?rust:denim,[-.44,0,-.53],[.27,.13,.02])
  }
}
