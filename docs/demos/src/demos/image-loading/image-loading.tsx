// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { Stage, type Act } from '../../../kit'
import type { DemoProps } from '../../types'
import { weaveTokens } from '../../looks/weave'
import { WeaveCanvas } from '../../weave-ui/canvas'
import { NodeLayer, type Box } from '../../weave-ui/nodes/nodes'
import './image-loading.css'

// The same image loads on two boards: by default, and with the loading effects.

type S = { ready: boolean; shown: boolean }

const initial: S = { ready: false, shown: true }

const DEFAULT: Box = { x: 40, y: 150, w: 400, h: 260 }
const EFFECTS: Box = { x: 520, y: 150, w: 400, h: 260 }

async function script(a: Act<S>) {
  await a.wait(3200)
  a.mark('ready')
  await a.set({ ready: true })
  await a.wait(3000)
  a.mark('reset')
  await a.set({ shown: false })
  await a.wait(400)
  await a.set({ ready: false })
  await a.set({ shown: true })
  await a.wait(500)
}

/** A flat illustration, so a loaded image cannot be mistaken for the skeleton. */
function Picture({ x, y, w, h }: Box) {
  const px = (v: number) => x + (v / 200) * w
  const py = (v: number) => y + (v / 120) * h
  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill="#8fa0d0" />
      <rect x={x} y={py(55)} width={w} height={py(120) - py(55)} fill="#f0b28c" />
      <circle cx={px(145)} cy={py(48)} r={(17 / 200) * w} fill="#ffe7b0" />
      <path d={`M${px(0)} ${py(95)} L${px(55)} ${py(45)} L${px(95)} ${py(90)} L${px(120)} ${py(70)} L${px(200)} ${py(120)} L${px(0)} ${py(120)} Z`} fill="#5c4a70" />
      <path d={`M${px(0)} ${py(105)} L${px(70)} ${py(85)} L${px(130)} ${py(110)} L${px(200)} ${py(95)} L${px(200)} ${py(120)} L${px(0)} ${py(120)} Z`} fill="#2b2547" />
    </>
  )
}

/** What the SDK draws with `style.loading.enabled`, with its default colors. */
function Skeleton({ x, y, w, h }: Box) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill="#e6e6ea" />
      <g transform={`translate(${x + w / 2} ${y + h / 2})`} fill="none" stroke="#b4b4be" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
        <rect x={-34} y={-27} width={68} height={54} rx={6} />
        <path d="M-26 18 L-8 -2 L4 10 L14 1 L26 14" />
        <circle cx={14} cy={-12} r={5} />
      </g>
      <g clipPath="url(#image-loading-clip)">
        <rect className="image-loading__sweep" x={x - w * 0.8} y={y} width={w * 0.8} height={h} fill="url(#image-loading-light)" />
      </g>
    </>
  )
}

export default function ImageLoading({ theme }: DemoProps) {
  return (
    <Stage<S> width={960} height={540} theme={theme} tokens={weaveTokens(theme)} initial={initial} poster={initial} script={script} className="image-loading">
      {(s) => (
        <WeaveCanvas className="image-loading-canvas" data-target="canvas">
          <NodeLayer>
            <defs>
              <clipPath id="image-loading-clip">
                <rect x={EFFECTS.x} y={EFFECTS.y} width={EFFECTS.w} height={EFFECTS.h} />
              </clipPath>
              <linearGradient id="image-loading-light">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line className="image-loading__divider" x1={480} y1={70} x2={480} y2={460} />
            <text className="image-loading__label" x={DEFAULT.x + DEFAULT.w / 2} y={118}>
              Default
            </text>
            <text className="image-loading__label" x={EFFECTS.x + EFFECTS.w / 2} y={118}>
              Loading effects
            </text>
            <g className="image-loading__images" style={{ opacity: s.shown ? 1 : 0 }}>
              {s.ready ? <Picture {...DEFAULT} /> : <rect x={DEFAULT.x} y={DEFAULT.y} width={DEFAULT.w} height={DEFAULT.h} fill="#aaaaaa" />}
              <Skeleton {...EFFECTS} />
              <g className={s.ready ? 'image-loading__fade' : undefined} style={{ opacity: s.ready ? 1 : 0 }}>
                <Picture {...EFFECTS} />
              </g>
            </g>
          </NodeLayer>
        </WeaveCanvas>
      )}
    </Stage>
  )
}
