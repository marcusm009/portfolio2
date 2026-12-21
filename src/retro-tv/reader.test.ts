import { existsSync,readFileSync } from "node:fs"
import { faces } from "../faces"
import { expect,it } from 'vitest'
import { focusedTransform,readerMode,scrollAngle } from './readerState'

it('keeps every seated tape visible through orbit and focus transitions',()=>{
  const seated={active:2,pending:null}
  expect(readerMode(true,true,seated)).toBe('interactive')
  expect(readerMode(false,true,seated)).toBe('display')
  expect(readerMode(true,false,seated)).toBe('display')
  for(const active of [0,1,3]) {
    expect(readerMode(true,true,{active,pending:null})).toBe('interactive')
    expect(readerMode(true,true,{active,pending:2})).toBe('hidden')
    expect(readerMode(true,true,{...seated,pending:active})).toBe('hidden')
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

it('preserves the projected glass bounds relative to the viewport layer',()=>{
  const panel={left:232.5,top:45.25,width:624,height:468}
  const layer={left:10,top:5}
  expect(focusedTransform(panel,layer,640,480)).toBe('translate(222.5px, 40.25px) scale(0.975, 0.975)')
  expect(focusedTransform({...panel,width:0},layer,640,480)).toBeUndefined()
})

it('pairs every tape with its fragment, local assets and standalone destination',()=>{
  const root=readFileSync('index.html','utf8')
  const pages=['about/','projects/','about/#resume','contact/']
  for(const [index,slug] of faces.entries()) {
    expect(root).toContain(`id="tape-${slug}"`)
    expect(root).toContain(`<!-- content:${slug} -->`)
    expect(root).toContain(`href="%BASE_URL%${pages[index]}" data-tape="${slug}"`)
    const html=readFileSync(`content/${slug}.html`,'utf8')
    for(const [,path] of html.matchAll(/src="(\/images\/[^"]+)"/g)) {
      expect(existsSync('public'+path),path).toBe(true)
    }
    if(slug==='resume') {
      expect(html).toContain('href="%BASE_URL%resume.pdf"')
      expect(readFileSync('public/resume.pdf').subarray(0,5).toString()).toBe('%PDF-')
      expect(readFileSync('about/index.html','utf8')).toContain('id="resume"')
    }
  }
})
