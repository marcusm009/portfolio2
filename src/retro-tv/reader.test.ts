import { expect,it } from 'vitest'
import fragment from '../../content/resume.html?raw'
import { focusedTransform,resumeMode,resumeContent,scrollAngle } from './readerState'

it('keeps the seated résumé visible through orbit and focus transitions',()=>{
  const seated={active:2,pending:null}
  expect(resumeMode(true,true,seated)).toBe('interactive')
  expect(resumeMode(false,true,seated)).toBe('display')
  expect(resumeMode(true,false,seated)).toBe('display')
  for(const active of [0,1,3]) {
    expect(resumeMode(true,true,{active,pending:null})).toBe('hidden')
    expect(resumeMode(true,true,{active,pending:2})).toBe('hidden')
    expect(resumeMode(true,true,{...seated,pending:active})).toBe('hidden')
  }
})

it('tracks scroll through 270 degrees and clamps elastic overscroll',()=>{
  const angle=(top:number)=>scrollAngle(top,600,200)!
  expect(angle(-1)).toBe(angle(0))
  expect(angle(0)).toBe(.8)
  expect(angle(200)).toBeCloseTo(.8-.75*Math.PI)
  expect(angle(400)).toBeCloseTo(.8-1.5*Math.PI)
  expect(angle(401)).toBe(angle(400))
  expect(scrollAngle(0,200,200)).toBeUndefined()
  expect(scrollAngle(0,100,200)).toBeUndefined()
})

it('resolves the real PDF at root and under a deployment prefix',()=>{
  for(const base of ['/','/preview/']) {
    const html=resumeContent(fragment,base)
    expect(html).toContain(`href="${base}resume.pdf"`)
    expect(html).not.toContain('%BASE_URL%')
  }
})

it('preserves the projected glass bounds relative to the viewport layer',()=>{
  const panel={left:232.5,top:45.25,width:624,height:468}
  const layer={left:10,top:5}
  expect(focusedTransform(panel,layer,640,480)).toBe('translate(222.5px, 40.25px) scale(0.975, 0.975)')
  expect(focusedTransform({...panel,width:0},layer,640,480)).toBeUndefined()
})
