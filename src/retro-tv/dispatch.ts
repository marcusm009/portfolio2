import type { Workshop } from './workshop'

export function dispatch(w:Workshop) {
  const {box,rounded,rod,label,kraft,brass,red,black,walnut}=w
  const iron=w.finish('painted iron','#234144',.22)
  const oak=w.surface('worktop','#97603d','grain')
  const paper=w.surface('stationery','#ffedc3','paper')
  const wall=w.finish('plaster','#294345',0)
  box(wall,[0,3,8],[60,36,.4])
  box(iron,[0,-3.45,0],[60,.2,40])
  for(let i=0;i<9;i++) {
    box(oak,[0,-.15,-2.72+i*.68],[14,.3,.674])
  }
  rounded(iron,[0,-.59,-2.85],[13.94,.6,.35],.08)
  box(brass,[0,-.42,-3.03],[13.8,.022,.02])
  for(const s of [-1,1]) {
    box(iron,[s*4.6,-1.98,-2.52],[.45,2.88,.47])
    for(let i=0;i<5;i++) rod(brass,[s*(i+1.2),-.64,-3.02],[s*(i+1.2),-.64,-3.055],.076)
  }
  label('M A I L   D I S P A T C H   /   0 4',[0,-.64,-3.031],2.02,.24,'#d1a565','#251919')

  // Open letter tray with folded metal lips and a screw-mounted nameplate.
  const x=3.32
  rounded(walnut,[x,.09,-1.78],[2.35,.18,1.6],.06)
  for(const s of [-1,1]) {
    rounded(red,[x+s*1.13,.31,-1.78],[.085,.42,1.58],.036)
    box(brass,[x+s*1.13,.53,-1.78],[.092,.025,1.58])
  }
  // Leave clearance for the TV's front right foot.
  rounded(red,[x,.33,-2.56],[2.35,.49,.095],.045)
  rounded(brass,[x,.34,-2.62],[2.19,.35,.053],.025)
  label('RECRUITER INBOX',[x,.34,-2.65],1.94,.286,'#ffdc90','#331b10')
  for(const s of [-1,1]) rod(black,[x+s*1.028,.34,-2.64],[x+s*1.028,.34,-2.66],.046)
  for(let i=0;i<5;i++) box(i%2?paper:kraft,[x,.21+.055*i,-1.78],[1.87,.053,1.21]).rotation.y=.06*Math.sin(i)

  // A string-tied application packet with a wax seal.
  const px=-2.12
  box(kraft,[px,.15,-2.05],[2.16,.3,1.24])
  box(paper,[px,.305,-2.05],[2.12,.015,1.21])
  box(kraft,[px,.32,-2.05],[2.17,.018,1.24])
  for(const dx of [-.72,.72]) {
    box(paper,[px+dx,.17,-2.05],[.035,.344,1.25])
  }
  box(paper,[px,.345,-2.05],[2.17,.024,.037])
  rod(red,[px,.35,-2.05],[px,.41,-2.05],.48,.43)
  rod(brass,[px,.41,-2.05],[px,.422,-2.05],.32)
  rod(red,[px,.422,-2.05],[px,.43,-2.05],.29)
  label('M. MILLS  /  PORTFOLIO',[px,.159,-2.675],1.33,.208,'#ffedc3','#522d1a')

  // Recessed sorting drawers behind the workbench.
  const recess=w.finish('shadow','#101d20')
  for(const s of [-1,1]) {
    const cx=s*6.5
    box(recess,[cx,2.5,6.2],[6.6,11,1.8])
    for(let row=0;row<8;row++) for(let col=0;col<3;col++) {
      const dx=cx+(col-1)*2.17, y=row*1.17-.9
      rounded(iron,[dx,y,5.32],[2.12,1.12,.14],.045)
      box(brass,[dx,y+.12,5.22],[.72,.29,.06])
      box(kraft,[dx,y+.12,5.18],[.62,.2,.03])
      rod(black,[dx-.29,y-.23,5.12],[dx+.29,y-.23,5.12],.09)
    }
  }
}
