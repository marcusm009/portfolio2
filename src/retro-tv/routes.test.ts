import { expect,it,vi } from 'vitest'
import { readRoute,selectRoute } from './routes'
import { ReadingMemory } from './readerState'

function stack() {
  return {state:{id:1},replaceState:vi.fn(),pushState:vi.fn()}
}

it('leaves the room at bare root and replays canonical links without writing history',()=>{
  const history=stack()
  for(const [index,hash] of ['#about','#projects','#resume','#contact',''].entries()) {
    expect(readRoute({pathname:'/',search:'',hash},history)).toBe(hash?index:undefined)
  }
  expect(history.replaceState).not.toHaveBeenCalled()
  expect(history.pushState).not.toHaveBeenCalled()
})

it.each([
  ['#video',1,'#projects'],['#new-horizons',2,'#resume'],['#form',3,'#contact'],
  ['#babylon-js',0,'#about'],['#bonus',0,'#about'],['#unknown',0,'#about']
] as const)('replaces %s in place',(hash,index,canonical)=>{
  const history=stack()
  expect(readRoute({pathname:'/',search:'',hash},history)).toBe(index)
  expect(history.replaceState).toHaveBeenCalledWith(history.state,'',canonical)
  expect(history.pushState).not.toHaveBeenCalled()
})

it('converts legacy URLs under the deployment prefix',()=>{
  const history=stack()
  expect(readRoute({pathname:'/preview/',search:'?/projects/&a=b~and~c=d',hash:''},history)).toBe(1)
  expect(history.replaceState).toHaveBeenCalledWith(history.state,'','/preview/?a=b&c=d#projects')
})

it('pushes a selection once even when followed by focus',()=>{
  const history=stack()
  selectRoute(2,'#about',history)
  selectRoute(2,'#resume',history)
  expect(history.pushState).toHaveBeenCalledExactlyOnceWith(null,'','#resume')
})

it('keeps independent scroll offsets and focus targets across swaps',()=>{
  const memory=new ReadingMemory()
  memory.save(2,340,3)
  memory.save(1,120,1)
  expect(memory.get(2)).toEqual({top:340,focus:3})
  expect(memory.get(0)).toEqual({top:0,focus:0})
  expect(memory.get(1)).toEqual({top:120,focus:1})
})
