// Orthographic projection of a double helix made of stippled ribbons.
export function observeHelix(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const observer = new ResizeObserver(() => {
    const { width: w, height: h } = canvas.getBoundingClientRect()
    const d = Math.min(devicePixelRatio, 2)
    canvas.width = w * d
    canvas.height = h * d
    ctx.scale(d, d)
    let seed = 4
    function random() {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    function dot(x: number, y: number, r: number, a: number) {
      ctx.globalAlpha = a
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#85ffdc'
    for (let i = 0; i < 450; i++)
      dot(random() * w, random() * h, random() ** 4 * 2 + 0.3, random() * 0.45)
    ctx.translate(w * 0.56, h * 0.53)
    ctx.rotate(-0.54)
    ctx.scale(w / 510, w / 510)
    for (let x = -350; x <= 350; x += 2) {
      const t = x / 57 + 0.8
      if (x % 14 === 0) {
        for (let j = -0.94; j < 1; j += 0.035) {
          dot(
            x + j * Math.sin(t) * 28,
            j * Math.cos(t) * 102,
            0.95,
            0.36 + 0.25 * Math.abs(j),
          )
        }
      }
      for (const sign of [1, -1]) {
        for (let i = -10; i <= 10; i++) {
          const angle = t + i * 0.022
          const z = sign * Math.sin(angle)
          const radius = 102 - 0.14 * i * i
          dot(
            x + z * 28,
            sign * Math.cos(angle) * radius,
            1.08 + 0.34 * z,
            0.57 + 0.38 * z,
          )
        }
      }
    }
  })
  observer.observe(canvas)
  return () => observer.disconnect()
}
