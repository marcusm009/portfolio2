import { benchFront,riser,sleeve } from './state'
import { color,type Workshop } from './workshop'

export function dispatch(w:Workshop) {
  const {box,rounded,rod,label,brass,red,black,walnut}=w
  const iron=w.finish('painted iron','#234144',.22)
  const oak=w.surface('worktop','#97603d','grain')
  const paper=w.surface('stationery','#ffedc3','paper')
  const wall=w.finish('plaster','#294345',0)
  box(wall,[0,3,8],[60,36,.4])
  box(iron,[0,-3.45,0],[60,.2,40])
  for(let i=0;i<12;i++) {
    box(oak,[0,-.15,benchFront+.34+i*.68],[14,.3,.674])
  }
  rounded(iron,[0,-.59,benchFront+.21],[13.94,.6,.35],.08)
  box(brass,[0,-.42,benchFront+.03],[13.8,.022,.02])
  for(const s of [-1,1]) {
    box(iron,[s*4.6,-1.98,benchFront+.58],[.45,2.88,.47])
    for(let i=0;i<5;i++) rod(brass,[s*(i+1.2),-.64,benchFront+.04],[s*(i+1.2),-.64,benchFront+.005],.076)
  }
  label('M A I L   D I S P A T C H   /   0 4',[0,-.64,benchFront+.031],2.02,.24,'#d1a565','#251919')

  // Open walnut equipment riser. The clear span stays empty for the deck.
  const base=w.group('deck station')
  const {width,height,depth}=riser
  base.box(walnut,[0,.06,0],[width,.12,depth])
  base.box(black,[0,height/2,depth/2-.06],[width-.36,height-.28,.12])
  base.box(iron,[0,.125,0],[width-.36,.01,depth-.24])
  base.rounded(walnut,[0,height-.08,0],[width,.16,depth],.055)
  base.box(brass,[0,height-.09,-depth/2],[width-.1,.018,.008])
  for(const sign of [-1,1]) {
    base.box(walnut,[0,.06,0],[width,.12,depth])
  base.box(black,[0,height/2,depth/2-.06],[width-.36,height-.28,.12])
  base.box(iron,[0,.125,0],[width-.36,.01,depth-.24])
  base.rounded(walnut,[sign*(width/2-.09),(height-.16)/2,.04],[.18,height-.16,depth-.16],.035)
  }

  // A brass-bound felt inset marks the square-ended case's contact patch.
  // Keep the worktop clear from its leading edge to the apron.
  const pad=w.group('case station')
  const felt=w.finish('bottle green felt','#244443',0)
  pad.box(brass,[0,0,0],[sleeve.width,.014,sleeve.depth])
  pad.box(felt,[0,.007,0],[sleeve.width-.05,.012,sleeve.depth-.05])
  for(const sign of [-1,1]) {
    pad.box(brass,[0,.014,sign*(sleeve.depth/2-.08)],[sleeve.width-.24,.004,.018])
    pad.box(brass,[sign*(sleeve.width/2-.13),.014,0],[.018,.004,sleeve.depth-.16])
  }

  const task=w.group('bench lamp')
  const shade=w.finish('enamel','#315956',.36)
  const bulb=w.finish('opal glass','#fff2bc')
  bulb.emissiveColor=color('#ffc16b')
  task.rod(black,[4.25,0,.94],[4.25,.08,.94],1.14)
  task.rod(shade,[4.25,.08,.94],[4.25,.22,.94],1.14,.86)
  task.rod(brass,[4.25,.2,.94],[4.6,2.25,1.12],.1)
  task.rod(shade,[4.6,2.25,1.12],[3.12,3.52,.24],.14)
  task.rod(brass,[4.6,2.25,1.25],[4.6,2.25,.99],.28)
  task.rod(black,[3.12,3.23,.24],[3.12,3.63,.24],.36)
  task.rod(shade,[3.12,2.83,.24],[3.12,3.36,.24],1.45,.52)
  task.rod(brass,[3.12,2.79,.24],[3.12,2.84,.24],1.46)
  const diffuser=task.rod(bulb,[3.12,2.765,.24],[3.12,2.8,.24],1.34)
  task.rod(black,[4.25,.046,.95],[4.95,.046,1.42],.08)
  task.rod(black,[4.95,.046,1.42],[5.12,.046,3.14],.08)
  task.rod(black,[5.12,.046,3.14],[5.12,-3.35,3.14],.08)

  for(let i=0;i<3;i++) {
    const slip=w.group('routing slip')
    slip.root.position.set(2.8+.14*i,.006+i*.014,.55-.2*i)
    slip.root.rotation.y=.28-i*.18
    slip.box(paper,[0,0,0],[1.58,.012,.85])
    const stamp=slip.label('ROUTE 04 / 18 OCT 198'+(7+i),[0,.008,.24],1.43,.13,'#ebd9ab','#403629')
    stamp.rotation.x=Math.PI/2
    for(const z of [.07,-.09,-.25]) slip.box(iron,[0,.007,z],[1.38,.002,.009])
  }

  const drawer=w.finish('aged enamel','#192f32',.05)
  const pull=w.finish('antique brass','#68523a',.1)
  const card=w.finish('old card','#897355',0)
  // Recessed sorting drawers behind the workbench.
  const recess=w.finish('shadow','#101d20')
  for(const s of [-1,1]) {
    const cx=s*6.5
    box(recess,[cx,2.5,6.2],[6.6,11,1.8])
    for(let row=0;row<8;row++) for(let col=0;col<3;col++) {
      const dx=cx+(col-1)*2.17, y=row*1.17-.9
      rounded(drawer,[dx,y,5.32],[2.12,1.12,.14],.045)
      box(pull,[dx,y+.12,5.22],[.72,.29,.06])
      box(col===0 && row===3 && s===1?red:card,[dx,y+.12,5.18],[.62,.2,.03])
      rod(black,[dx-.29,y-.23,5.12],[dx+.29,y-.23,5.12],.09)
    }
  }
  return {base:base.root,pad:pad.root,task:task.root,diffuser}
}
