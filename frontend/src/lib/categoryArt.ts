// Each category gets a stable colourway so cards read at a glance without stock photos.
const ARTS = [
  'from-volt to-lime-300 text-ink',
  'from-orange-400 to-rose-500 text-white',
  'from-violet-500 to-indigo-700 text-white',
  'from-sky-300 to-cyan-500 text-ink',
  'from-emerald-400 to-teal-700 text-white',
  'from-amber-200 to-orange-300 text-ink',
]

export function categoryArt(category: string) {
  let h = 0
  for (const ch of category) h = (h * 40 + ch.charCodeAt(0)) >>> 0
  return ARTS[h % ARTS.length]
}
