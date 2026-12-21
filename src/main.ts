document.documentElement.classList.add('scene')
import('./retro-tv/main').catch(fallback)

export function fallback(error:unknown) {
  console.error('Portfolio scene unavailable',error)
  document.documentElement.classList.remove('scene')
  document.body.replaceChildren(document.querySelector('main')!)
}
