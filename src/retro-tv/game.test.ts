import { it,expect,vi } from 'vitest'
import { benchPause } from '../pause'
import { hud } from '../gameState'
import { deckEffects } from '../sound'
import { preferences } from '../preferences'

it('locks input through a winning landing and freezes only after delivery',()=>{
  const now=vi.spyOn(performance,'now').mockReturnValue(100)
  try {
    const pause=benchPause()
    pause.request()
    expect(pause.locked).toBe(true)
    for(const phase of ['rolling','dropping','complete'] as const)
      expect(pause.settle(hud(phase).canRoll)).toBe(false)
    now.mockReturnValue(1800)
    expect(pause.settle(hud('reset').canRoll)).toBe(true)
    now.mockReturnValue(8000)
    expect(pause.now()).toBe(1800)
    pause.resume()
    expect(pause.locked).toBe(false)
    now.mockReturnValue(8200)
    expect(pause.now()).toBe(2000)
  } finally { now.mockRestore() }
})

it('persists the last audible detent across mute and leaves music untouched',()=>{
  vi.stubGlobal('window',{})
  try {
    const data=new Map<string,string>()
    const settings=()=>preferences(()=>({
      getItem:key=>data.get(key)??null,
      setItem:(key,value)=>{data.set(key,value)},
    }))
    settings().saveVolume('music',37)
    const deck=deckEffects(settings())
    deck.turn()
    deck.turn()
    expect(deck.level()).toBe(50)
    deck.mute()
    const reload=deckEffects(settings())
    expect(reload.level()).toBe(0)
    reload.mute()
    expect(reload.level()).toBe(50)
    expect(settings().volume('music')).toBe(37)
  } finally { vi.unstubAllGlobals() }
})
