// Each category gets a stable colourway so cards read at a glance without stock photos.
const ARTS = [
  'from-sage to-moss text-cream',
  'from-sand to-[#d2bd93] text-ink',
  'from-gold to-[#d99a2b] text-ink',
  'from-moss to-ink text-gold',
  'from-[#b9cdb5] to-sage text-ink',
  'from-clay to-[#9c5c37] text-cream',
]

export function categoryArt(category: string) {
  let h = 0
  for (const ch of category) h = (h * 40 + ch.charCodeAt(0)) >>> 0
  return ARTS[h % ARTS.length]
}
