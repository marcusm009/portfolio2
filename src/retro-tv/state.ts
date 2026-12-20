export const channels = [
  ['About','Marcus Mills','Software Engineer','Charles Schwab  /  Denver, CO','Python · C# · JavaScript · SQL'],
  ['Projects','Selected work','Political Bias Detector','Chrome extension + GPT-2','3D portfolio  /  Babylon.js'],
  ['Résumé','Experience','2023–now   Sr. Engineer, Schwab','2021–23    Test Engineer, Schwab','2020–21    Motorola Solutions','2020       B.S. Computer Science'],
  ['Contact','Get in touch','marcusm009@gmail.com','github.com/marcusm009','linkedin.com/in/mmills926'],
]
export const screen = {x:-.57,y:2.35,z:-1.32,width:3.84,height:2.88}
export const fov=.62
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))

export function tune(current:number,key:string) {
  if (/^[1-4]$/.test(key)) return Number(key)-1
  const step=key==='ArrowRight'?1:key==='ArrowLeft'?-1:0
  return (current+step+channels.length)%channels.length
}

export function framing(aspect:number,focus:boolean,yaw=0,tilt=0) {
  const tangent=Math.tan(fov/2)
  if(focus) return {
    x:screen.x,y:screen.y,z:screen.z,
    radius:Math.max(screen.height,screen.width/aspect)/1.8/tangent
  }
  const x=.62,y=2.78
  let radius=0
  // Fit the projected corners of each prop, accounting for depth during orbit.
  for(const [left,right,bottom,top,front,back] of [
    [-2.8,2.8,0,4.2,-1.6,1.1],[-1.92,1.55,4.2,6.25,0,.2],
    [-3.21,4.5,0,.6,-2.7,-.98],[-1.1,1.1,-.8,0,-3.1,-3],
  ]) {
    for(const dx of [left-x,right-x]) for(const dy of [bottom-y,top-y]) for(const z of [front,back]) {
      const side=dx*Math.cos(yaw)+z*Math.sin(yaw)
      const forward=z*Math.cos(yaw)-dx*Math.sin(yaw)
      const up=dy*Math.cos(tilt)+forward*Math.sin(tilt)
      const depth=forward*Math.cos(tilt)-dy*Math.sin(tilt)
      radius=Math.max(radius,Math.max(Math.abs(side)/aspect,Math.abs(up))/(.9*tangent)-depth)
    }
  }
  return {x,y,z:0,radius}
}
