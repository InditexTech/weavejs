// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { ArrangeToolScene } from '../../weave-ui/scenes/action-scenes'
import type { DemoProps } from '../../types'

export default function DistributeNodesTool({ theme }: DemoProps) {
  return <ArrangeToolScene theme={theme} name="distribute-nodes-tool" kind="distribute" />
}
