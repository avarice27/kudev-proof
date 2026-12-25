import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

await mkdir('.local/photos', { recursive: true })
for (const unit of ['AC-01', 'AC-02', 'AC-03']) {
  for (const phase of ['before', 'after']) {
    const label = unit + ' ' + phase
    const color = phase === 'after' ? '#146B62' : '#51616D'
    const illustration = `<svg width="900" height="540" xmlns="http://www.w3.org/2000/svg">
      <rect width="900" height="540" fill="#E8F4F1"/>
      <rect x="120" y="100" width="660" height="220" rx="36" fill="white" stroke="${color}" stroke-width="6"/>
      <rect x="155" y="245" width="590" height="44" rx="12" fill="${color}"/>
      <circle cx="705" cy="165" r="14" fill="${color}"/>
      <text x="450" y="430" font-family="sans-serif" text-anchor="middle" font-size="48" fill="${color}">DEMO · ${label}</text>
    </svg>`
    await sharp(Buffer.from(illustration)).jpeg().toFile('.local/photos/' + label + '.jpg')
  }
}
