// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { ArrangeToolScene } from '../../weave-ui/scenes/action-scenes'
import type { DemoProps } from '../../types'

export default function MatchSizeNodesTool({ theme }: DemoProps) {
  return <ArrangeToolScene theme={theme} name="match-size-nodes-tool" kind="matchSize" />
}
