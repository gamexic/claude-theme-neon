import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENE, SCENE_STILL } from './scene.js'

// Neón nocturno: negro profundo con azul eléctrico y morado neón.
// Hecho para modo oscuro.
const { theme, problems } = makeColors({
  label: 'Neón nocturno',
  only: 'dark',
  roles: { accent: '#3d8bff', danger: '#ff3d81', success: '#39e6a0', warning: '#ffc94d', pro: '#b84dff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#07060f',
        'surface-1': '#0d0b1c',
        'surface-2': '#131029',
        'surface-3': '#191533',
        'text-primary': '#eef0ff',
        'text-secondary': '#bcb8e6',
        'text-muted': '#9590c8',
      },
    },
  },
})

// Escena animada normalmente; quieta si la Mac tiene activo el ahorro de batería.
const look = (still: boolean): ThemeSetArgs => ({
  colors: theme,
  backdrop: {
    scene: still ? 'neon-nocturno-quieto' : 'neon-nocturno',
    glass: { blur: 6, tint: '#0b0a1a', opacity: 0.32 },
  },
  overrideColorScheme: 'dark',
})

// Cada cuánto se vuelve a mirar el modo de energía.
const CHECK_EVERY_MS = 30_000

type Run = (argv: readonly string[]) => Promise<{ exitCode: number; stdout: string }>

// `pmset -g` imprime «lowpowermode 1» con el ahorro de batería activo.
// Fuera de macOS, o si falla, se asume que no hay ahorro y se anima.
const isLowPower = async (run: Run): Promise<boolean> => {
  try {
    const { exitCode, stdout } = await run(['/usr/bin/pmset', '-g'])
    return exitCode === 0 && /^\s*lowpowermode\s+1\b/m.test(stdout)
  } catch {
    return false
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    // Al iniciar la sesión a veces aún no hay app conectada (isDrawn: false),
    // pero el tema se pinta igual cuando se conecta, así que no se avisa nada.
    $.ui.status(undefined)

    const run: Run = argv => $.process.run(argv, { timeoutMs: 5_000 })
    let still = await isLowPower(run)
    await $.theme.set(look(still))

    // Si el ahorro de batería se activa o se apaga durante la sesión, se cambia
    // la escena sin esperar a una sesión nueva.
    $.clock.every(CHECK_EVERY_MS, async () => {
      const now = await isLowPower(run)

      if (now !== still) {
        still = now
        await $.theme.set(look(still))
      }
    })

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    const { scene } = e.props

    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || (scene !== 'neon-nocturno' && scene !== 'neon-nocturno-quieto')) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)

    return scene === 'neon-nocturno-quieto' ? (
      <Svg source={SCENE_STILL} alt="Noche negra con luces de neón azul y morado, naves quietas y una rejilla synthwave" isInteractive />
    ) : (
      <Svg source={SCENE} alt="Noche negra con luces de neón azul y morado y una rejilla que avanza" isInteractive />
    )
  })
}
