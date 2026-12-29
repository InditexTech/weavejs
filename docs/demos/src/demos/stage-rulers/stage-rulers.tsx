// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { Stage, type Act, type Point } from '../../../kit'
import type { DemoProps } from '../../types'
import { weaveTokens } from '../../looks/weave'
import { WeaveCanvas } from '../../weave-ui/canvas'
import { EllipseNode, NodeLayer, NodeSelection, RectNode, type Box } from '../../weave-ui/nodes/nodes'
import { WeaveToolbar } from '../../weave-ui/toolbar'
import '../../weave-ui/scenes/scenes.css'
import './stage-rulers.css'

// The rulers read the canvas: the extent of the selection and the pointer position.

const WIDTH = 960
const HEIGHT = 540
const SIZE = 20
const REST: Point = { x: 780, y: 420 }
const START: Box = { x: 260, y: 160, w: 200, h: 120 }
const END = { x: 420, y: 260 }
const EMPTY: Point = { x: 740, y: 140 }
const center = (at: { x: number; y: number }): Point => ({ x: at.x + START.w / 2, y: at.y + START.h / 2 })

type S = { x: number; y: number; selected: boolean; pointer: Point }

const initial: S = { x: START.x, y: START.y, selected: false, pointer: REST }
const poster: S = { x: END.x, y: END.y, selected: true, pointer: center(END) }

const track = (a: Act<S>) => (at: Point) => a.put({ pointer: { x: at.x, y: at.y } })

async function moveTo(a: Act<S>, at: Point, duration = 900) {
  await a.move(at, { duration, onMove: track(a) })
}

async function dragTo(a: Act<S>, to: { x: number; y: number }) {
  await a.drag(
    center(to),
    (at) => a.put({ x: at.x - START.w / 2, y: at.y - START.h / 2, pointer: { x: at.x, y: at.y } }),
    { duration: 1600 },
  )
}

async function script(a: Act<S>) {
  await a.wait(900)
  a.mark('select')
  await moveTo(a, center(START))
  await a.click()
  await a.set({ selected: true })
  await a.wait(900)
  a.mark('drag')
  await dragTo(a, END)
  await a.wait(1400)
  a.mark('point')
  await moveTo(a, EMPTY)
  await a.wait(1800)
  a.mark('reset')
  await moveTo(a, center(END), 700)
  await dragTo(a, START)
  await moveTo(a, REST, 800)
  await a.click()
  await a.set({ selected: false })
  await a.wait(700)
}

const range = (to: number, step: number) => Array.from({ length: Math.ceil(to / step) }, (_, i) => i * step)

function Pill({ at, value, axis, kind }: { at: number; value: number; axis: 'x' | 'y'; kind: 'edge' | 'pointer' }) {
  const width = String(value).length * 6 + 8
  return (
    <g className={`rulers__pill rulers__pill--${kind}`} transform={axis === 'x' ? `translate(${at} 3)` : `translate(3 ${at + width}) rotate(-90)`}>
      <rect width={width} height={14} rx={3} />
      <text x={4} y={10.5}>
        {value}
      </text>
    </g>
  )
}

function Ruler({ axis, pointer, extent }: { axis: 'x' | 'y'; pointer: number; extent: { from: number; to: number } | null }) {
  const length = axis === 'x' ? WIDTH : HEIGHT
  // drawn horizontally, then turned for the left ruler
  const place = axis === 'x' ? undefined : 'matrix(0 1 1 0 0 0)'
  const width = (value: number) => String(value).length * 6 + 8
  return (
    <g>
      <g transform={place}>
        <rect className="rulers__strip" width={length} height={SIZE} />
        {extent && <rect className="rulers__band" x={extent.from} width={extent.to - extent.from} height={SIZE} />}
        {range(length, 20).map((v) => (
          <rect key={v} className="rulers__tick" x={v} y={v % 100 === 0 ? 12 : 16} width={1} height={v % 100 === 0 ? 8 : 4} />
        ))}
        <rect className="rulers__border" y={SIZE - 1} width={length} height={1} />
        {extent && [extent.from, extent.to].map((edge, i) => <rect key={i} className="rulers__edge" x={edge} width={1} height={SIZE} />)}
        <rect className="rulers__cursor" x={pointer} width={1} height={SIZE} />
      </g>
      {range(length, 100).map((v) => (
        <text key={v} className="rulers__label" transform={axis === 'x' ? `translate(${v + 3} 10)` : `translate(10 ${v + 3 + String(v).length * 6}) rotate(-90)`}>
          {v}
        </text>
      ))}
      {extent && (
        <>
          <Pill axis={axis} kind="edge" at={extent.from - 2 - width(Math.round(extent.from))} value={Math.round(extent.from)} />
          <Pill axis={axis} kind="edge" at={extent.to + 2} value={Math.round(extent.to)} />
        </>
      )}
      <Pill axis={axis} kind="pointer" at={pointer + 2} value={Math.round(pointer)} />
    </g>
  )
}

export default function StageRulers({ theme }: DemoProps) {
  return (
    <Stage<S>
      width={WIDTH}
      height={HEIGHT}
      theme={theme}
      tokens={weaveTokens(theme)}
      className="wv-scene stage-rulers"
      initial={initial}
      poster={poster}
      script={script}
      cursor={{ at: REST, style: 'real', ripple: true }}
    >
      {(s) => {
        const node = { x: s.x, y: s.y, w: START.w, h: START.h }
        return (
          <WeaveCanvas className="wv-scene__canvas" data-target="canvas">
            <NodeLayer>
              <RectNode {...node} />
              <EllipseNode x={680} y={300} w={160} h={100} />
              <NodeSelection className="wv-instant" {...node} show={s.selected} />
            </NodeLayer>
            <div className="wv-scene__toolbar">
              <WeaveToolbar active="move" />
            </div>
            <svg className="wv-fill rulers" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden>
              <Ruler axis="x" pointer={s.pointer.x} extent={s.selected ? { from: s.x, to: s.x + START.w } : null} />
              <Ruler axis="y" pointer={s.pointer.y} extent={s.selected ? { from: s.y, to: s.y + START.h } : null} />
              <rect className="rulers__strip" width={SIZE} height={SIZE} />
              <rect className="rulers__border" x={SIZE - 1} width={1} height={SIZE} />
              <rect className="rulers__border" y={SIZE - 1} width={SIZE} height={1} />
            </svg>
          </WeaveCanvas>
        )
      }}
    </Stage>
  )
}
