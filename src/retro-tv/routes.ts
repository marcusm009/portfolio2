import { nextHash,parseFace,syncFace } from '../faces'
import { legacyTarget } from '../legacy'

type Address=Pick<Location,'pathname'|'search'|'hash'>
type Stack=Pick<History,'state'|'replaceState'|'pushState'>

export function readRoute(url:Address=location,stack:Stack=history) {
  const legacy=legacyTarget(url.search)
  if(legacy) {
    stack.replaceState(stack.state,'',url.pathname+legacy)
    return parseFace(legacy.slice(legacy.lastIndexOf('#')))
  }
  if(!url.hash) return undefined
  const index=parseFace(url.hash)??0
  syncFace(index,url.hash,stack)
  return index
}

export function selectRoute(index:number,current=location.hash,stack:Stack=history) {
  const hash=nextHash(index,current)
  if(hash) stack.pushState(null,'',hash)
}
