import { expect,it } from 'vitest'
import { deck,deckFloor,inch,riser,sleeve } from './state'
import { bays,cassette,loaded } from './tapes'
import { deckMouth,seated,slot } from './vcr'

it('packs four true-scale VHS tapes into a double cube',()=>{
  expect(deck.width/inch).toBeCloseTo(17)
  expect(cassette.width/inch).toBeCloseTo(7.4)
  expect(cassette.height).toBe(inch)
  expect(cassette.depth).toBe(4*inch)
  expect(cassette.width/(4*cassette.height)).toBeCloseTo(1.85)
  expect(sleeve.width).toBe(2*sleeve.height)
  expect(sleeve.depth).toBe(sleeve.height)
  expect((sleeve.width-cassette.width)/inch).toBeCloseTo(1.1)
  expect(deck.width).toBeLessThan(riser.width-.36)
  expect(deck.height+deckFloor).toBeLessThan(riser.height-.16)
})

it('reserves the loaded reel’s row and clears the front before lateral travel',()=>{
  expect(bays.map(b=>b.reel.title)).toEqual(['ABOUT','PROJECTS','RÉSUMÉ','CONTACT'])
  expect(loaded.number).toBe('01')
  expect(bays.filter(b=>b.reel===loaded).map(b=>b.reel)).toEqual([loaded])
  for(const [i,{bay,extracted}] of bays.entries()) {
    expect(bay.x).toBe(extracted.x)
    expect(bay.y).toBe(extracted.y)
    expect(bay.y-cassette.height/2).toBeGreaterThan(0)
    expect(bay.y+cassette.height/2).toBeLessThan(sleeve.height)
    if(i) expect(bays[i-1].bay.y-bay.y).toBeGreaterThan(cassette.height)
    expect(Math.abs(bay.z)+cassette.depth/2).toBeLessThan(sleeve.depth/2)
    expect(extracted.z+cassette.depth/2).toBeLessThan(-sleeve.depth/2)
  }
})

it('slides long edge first between guides and seats beyond the flap sweep',()=>{
  expect(deckMouth.x).toBe(seated.x)
  expect(deckMouth.y).toBe(seated.y)
  expect(slot.width-.072).toBeGreaterThan(cassette.width)
  expect(seated.y-cassette.height/2).toBeCloseTo(slot.bottom)
  expect(seated.y+cassette.height/2).toBeLessThan(slot.top-.023-.019)
  expect(deckMouth.z+cassette.depth/2).toBeLessThan(-deck.depth/2)
  expect(seated.z-cassette.depth/2).toBeGreaterThan(-deck.depth/2+.064+slot.flap)
  expect(seated.z+cassette.depth/2).toBeLessThan(.46)
})
