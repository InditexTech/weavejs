// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type {
  WeaveImageAdjustments,
  WeaveImageAdjustmentsConfig,
} from './types';

export const WEAVE_IMAGE_ADJUSTMENTS_VERSION = 1;

export const WEAVE_IMAGE_ADJUSTMENTS_RANGES = {
  sharpness: { min: -100, max: 100, neutral: 0 },
  brightness: { min: -100, max: 100, neutral: 0 },
  contrast: { min: -100, max: 100, neutral: 0 },
  saturation: { min: 0, max: 400, neutral: 100 },
  temperature: { min: 1500, max: 11500, neutral: 6500 },
} as const;

export const WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL: WeaveImageAdjustments = {
  sharpness: 0,
  brightness: 0,
  contrast: 0,
  saturation: 100,
  temperature: 6500,
  recolor: null,
  negate: false,
  version: WEAVE_IMAGE_ADJUSTMENTS_VERSION,
};

export const WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_CONFIG: WeaveImageAdjustmentsConfig =
  {
    // iOS Safari does not create a canvas above about 16.7 million pixels
    maxPixels: 16_777_216,
    previewMaxSide: 1600,
  };

export const WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_QUALITY = 0.92;

export const WEAVE_IMAGE_ADJUSTMENTS_RENDER_TIMEOUT_MS = 120_000;

export const WEAVE_IMAGE_ADJUSTMENTS_KELVIN_STEP = 100;

/**
 * Per-channel gains (red, green, blue) in 12-bit fixed point, one triplet for
 * every 100 K from 1500 K to 11500 K, relative to 6500 K (which is 4096 for the
 * three channels) and normalised to keep the luminance. They come from the
 * black-body approximation of Tanner Helland, with each channel limited to
 * 16 or more, and are a constant so that the result does not depend on the
 * `log` and `pow` of the engine.
 */
export const WEAVE_IMAGE_ADJUSTMENTS_KELVIN_GAINS: readonly number[] = [
  7848, 3343, 502, 7586, 3423, 485, 7354, 3493, 471, 7149, 3556, 457, 6965,
  3612, 446, 6799, 3662, 435, 6614, 3689, 717, 6442, 3710, 1009, 6287, 3731,
  1263, 6147, 3750, 1488, 6019, 3768, 1687, 5901, 3785, 1865, 5793, 3801, 2025,
  5692, 3816, 2170, 5599, 3830, 2302, 5512, 3844, 2423, 5431, 3857, 2534, 5355,
  3869, 2637, 5283, 3881, 2731, 5215, 3892, 2819, 5151, 3903, 2901, 5091, 3913,
  2978, 5033, 3923, 3049, 4979, 3932, 3117, 4927, 3942, 3180, 4877, 3950, 3239,
  4830, 3959, 3296, 4785, 3967, 3349, 4741, 3974, 3400, 4700, 3982, 3448, 4660,
  3989, 3493, 4622, 3996, 3537, 4585, 4003, 3578, 4549, 4010, 3618, 4515, 4016,
  3655, 4482, 4022, 3692, 4451, 4028, 3726, 4420, 4034, 3760, 4390, 4039, 3791,
  4361, 4045, 3822, 4333, 4050, 3852, 4306, 4055, 3880, 4280, 4060, 3908, 4255,
  4065, 3934, 4230, 4070, 3960, 4206, 4075, 3984, 4183, 4079, 4008, 4160, 4083,
  4031, 4138, 4088, 4053, 4117, 4092, 4075, 4096, 4096, 4096, 4080, 4094, 4161,
  4145, 4067, 4237, 4117, 4071, 4284, 4092, 4074, 4326, 4070, 4077, 4363, 4051,
  4079, 4397, 4032, 4081, 4429, 4016, 4083, 4458, 4000, 4085, 4485, 3986, 4087,
  4510, 3973, 4088, 4534, 3960, 4090, 4556, 3949, 4091, 4577, 3938, 4092, 4597,
  3927, 4094, 4617, 3917, 4095, 4635, 3908, 4096, 4652, 3899, 4097, 4669, 3890,
  4098, 4685, 3882, 4099, 4701, 3874, 4100, 4716, 3866, 4100, 4730, 3859, 4101,
  4744, 3852, 4102, 4758, 3845, 4103, 4771, 3838, 4103, 4783, 3832, 4104, 4796,
  3826, 4105, 4807, 3819, 4105, 4819, 3814, 4106, 4830, 3808, 4106, 4841, 3803,
  4107, 4852, 3797, 4107, 4862, 3792, 4108, 4872, 3787, 4108, 4882, 3782, 4109,
  4892, 3777, 4109, 4902, 3772, 4110, 4911, 3768, 4110, 4920, 3763, 4111, 4929,
  3759, 4111, 4938, 3755, 4112, 4946, 3751, 4112, 4954, 3746, 4112, 4963, 3742,
  4113, 4971, 3738, 4113, 4979, 3735, 4114, 4986, 3731, 4114, 4994, 3727, 4114,
  5001, 3723, 4115, 5009,
];
