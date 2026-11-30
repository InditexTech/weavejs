## Purpose

Defines how the brush tool samples and smooths pointer pressure while a stroke is being drawn, so that pressure-driven stroke width reflects only the current stroke's own input and never carries over state left behind by a previously completed, unrelated stroke.

## Requirements

### Requirement: Stroke-start pressure baseline is independent of prior strokes
The system SHALL compute the pressure-smoothing state used for a new stroke's first pointer sample starting from a neutral, fixed baseline, and SHALL discard any pressure-smoothing state, pointer position, or pointer timestamp retained from a previously completed stroke before that first sample is produced.

#### Scenario: New stroke starts right after a high-pressure stroke ends
- **WHEN** a user finishes a stroke while its smoothed pressure was high, then immediately begins a new stroke
- **THEN** the new stroke's first pointer sample is smoothed against the neutral baseline, not against the pressure the previous stroke ended on

#### Scenario: New stroke starts far from where the previous stroke ended
- **WHEN** a user begins a new stroke at a screen position far from the previous stroke's last recorded position, shortly after that stroke ended
- **THEN** the system does not treat the distance between the two strokes' positions as movement velocity for the new stroke's first sample

### Requirement: Pressure-smoothing state is scoped to a single stroke
The system SHALL treat pressure-smoothing state (accumulated smoothed pressure, last known pointer position, last known pointer timestamp, and any provisional/predicted sample bookkeeping) as belonging to exactly one stroke, resetting it when a stroke starts and before that stroke's first pressure sample is computed — not after.

#### Scenario: Consecutive strokes in one drawing session are sampled independently
- **WHEN** a user draws several separate strokes in the same drawing session without switching tools between them
- **THEN** each stroke's first pressure sample is unaffected by the pressure-smoothing state left behind by any earlier stroke in that session

#### Scenario: Rapid successive strokes do not compound pressure
- **WHEN** a user draws several strokes in quick succession, each starting soon after the previous one ends
- **THEN** no stroke's first-sample pressure is pulled higher or lower by the ending pressure of the stroke before it

### Requirement: A stroke's first recorded pressure is corrected once a real second sample exists
The system SHALL, under the legacy start policy (the default), treat a stroke's first (pointer-down) pressure sample as provisional, and SHALL replace it with the pressure of the stroke's first real (non-speculative) movement sample as soon as that sample is available, so that an unrepresentative initial contact reading does not persist for the lifetime of the stroke. A profile MAY select a different start policy (average of the first readings, or none); under those policies the first point's pressure SHALL follow the selected policy instead.

#### Scenario: An elevated initial contact pressure is corrected by the next real sample
- **WHEN** a stroke's first pointer sample reports a pressure noticeably higher than the pressure reported by the very next real pointer sample and the start policy is the legacy one
- **THEN** the stroke's first recorded point ends up with the second sample's pressure, not the first sample's

#### Scenario: Speculative (predicted) samples do not perform this correction
- **WHEN** the pointing device's next reported sample after stroke start is a speculative/predicted sample rather than a real one
- **THEN** the stroke's first recorded point's pressure is left unchanged until a real sample arrives

#### Scenario: The correction only applies to the transition from one point to two
- **WHEN** a stroke already has two or more recorded points
- **THEN** later samples do not further modify the first point's pressure

#### Scenario: A different start policy
- **WHEN** the profile selects the average-of-first-readings policy
- **THEN** the first point's pressure is the average of the first readings, and the legacy replacement is not applied

### Requirement: Zero pressure from a pen is preserved when configured
The system SHALL support a pressure setting, per profile, that keeps a reported pressure of 0 from a pen as a very low pressure instead of replacing it with the neutral value 0.5, or holds the last non-zero pressure. Under the legacy setting (the default) a reported pressure of 0 SHALL continue to be replaced by 0.5. Pointers that do not report pressure SHALL always use the neutral value.

#### Scenario: Pen lift-off with the keep setting
- **WHEN** a pen reports pressure falling to 0 at the end of a stroke and the keep setting is selected
- **THEN** the recorded pressures fall towards the pressure floor without a rise to 0.5

#### Scenario: Legacy setting
- **WHEN** the legacy setting is selected and a pen reports pressure 0
- **THEN** the sample is recorded as if its pressure were 0.5

#### Scenario: A mouse
- **WHEN** a mouse draws a stroke
- **THEN** every point has the neutral pressure 0.5 regardless of the setting

### Requirement: Pressure filtering is selectable per profile
The system SHALL support, per profile, a pressure filter that is one of: legacy (the current velocity-adaptive smoothing), time-based smoothing with a configurable time constant, One Euro filter, or none. Every filter SHALL leave the first sample of a stroke unaffected by earlier strokes, and SHALL never produce a non-finite pressure.

#### Scenario: Time-based smoothing at different report rates
- **WHEN** the same pressure signal is reported at 133 Hz and at 240 Hz with time-based smoothing
- **THEN** the filtered pressure curves agree within a small tolerance

#### Scenario: Filter off
- **WHEN** the filter is none
- **THEN** recorded pressures equal the reported pressures, subject only to the pressure floor

#### Scenario: Invalid sample
- **WHEN** a sample reports a non-finite pressure
- **THEN** the filter state stays finite and the sample is recorded with the neutral pressure

### Requirement: Velocity-synthesised pressure
When a profile sets `pressure.synth` to `velocity`, the system SHALL derive the pressure of each point from the pointer speed in screen pixels per millisecond, independent of zoom, and SHALL store it in the recorded points at capture so that simplification and every viewer see the same widths. It SHALL apply only where the device reports no pressure; real pen pressure SHALL be unchanged. The default SHALL leave pressure as before.

#### Scenario: Mouse, fast stroke
- **WHEN** a mouse draws quickly with `synth` set to `velocity`
- **THEN** recorded pressures are lower than for a slow stroke over the same path

#### Scenario: Zoom
- **WHEN** the same screen movement is drawn at two zoom levels
- **THEN** the synthesised pressures are equal

#### Scenario: Pen
- **WHEN** a pen that reports pressure draws with `synth` set to `velocity`
- **THEN** the recorded pressure is the pen's pressure

#### Scenario: Default
- **WHEN** `synth` is not set
- **THEN** pressure is recorded as in the previous release
