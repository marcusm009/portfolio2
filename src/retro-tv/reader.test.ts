import { expect,it } from 'vitest'
import fragment from '../../content/resume.html?raw'
import { liveResume,resumeContent,scrollAngle } from './readerState'

it('only shows a seated résumé after focus settles',()=>{
  const seated={active:2,pending:null}
  expect(liveResume(true,true,seated)).toBe(true)
  expect(liveResume(false,true,seated)).toBe(false)
  expect(liveResume(true,false,seated)).toBe(false)
  for(const active of [0,1,3]) {
    expect(liveResume(true,true,{active,pending:null})).toBe(false)
    expect(liveResume(true,true,{active,pending:2})).toBe(false)
    expect(liveResume(true,true,{...seated,pending:active})).toBe(false)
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
