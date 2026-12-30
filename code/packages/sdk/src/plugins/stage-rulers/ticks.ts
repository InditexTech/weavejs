// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export type WeaveStageRulersTicks = {
  step: number;
  major: number[];
  minor: number[];
};

const STEPS = [
  { factor: 1, divisions: 5 },
  { factor: 2, divisions: 4 },
  { factor: 5, divisions: 5 },
  { factor: 10, divisions: 5 },
];

/** The distance between labelled ticks, and the parts it is split in. */
export const getTickStep = (
  scale: number,
  minSpacing: number
): { step: number; divisions: number } | null => {
  const minStep = minSpacing / scale;

  if (!Number.isFinite(minStep) || minStep <= 0) return null;

  const power = 10 ** Math.floor(Math.log10(minStep));
  const { factor, divisions } =
    STEPS.find((candidate) => candidate.factor * power >= minStep - 1e-9) ??
    STEPS.at(-1)!;

  return { step: Number((factor * power).toPrecision(12)), divisions };
};

export const getTicks = ({
  from,
  to,
  scale,
  minSpacing,
}: {
  from: number;
  to: number;
  scale: number;
  minSpacing: number;
}): WeaveStageRulersTicks => {
  const tickStep = getTickStep(scale, minSpacing);

  if (!tickStep) {
    return { step: 0, major: [], minor: [] };
  }

  const { step, divisions } = tickStep;
  const gap = step / divisions;
  const decimals = Math.max(0, Math.ceil(-Math.log10(gap)) + 1);

  const major: number[] = [];
  const minor: number[] = [];

  for (let i = Math.ceil(from / gap - 1e-9); i * gap <= to + 1e-9; i++) {
    // adding 0 turns -0 into 0
    const value = Number((i * gap).toFixed(decimals)) + 0;
    (i % divisions === 0 ? major : minor).push(value);
  }

  return { step, major, minor };
};
