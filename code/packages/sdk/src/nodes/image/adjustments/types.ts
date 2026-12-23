// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export type WeaveImageRecolorPreset = 'grayscale' | 'sepia' | 'washout';

export type WeaveImageRecolor =
  | { type: WeaveImageRecolorPreset }
  | { type: 'tint'; color: string };

/**
 * The picture adjustments of an image. Every value that is not given is read
 * as unchanged, and values outside their range are clamped to it.
 */
export type WeaveImageAdjustments = {
  /** -100 to 100, 0 is unchanged. Negative values blur. */
  sharpness: number;
  /** -100 to 100, 0 is unchanged. */
  brightness: number;
  /** -100 to 100, 0 is unchanged. */
  contrast: number;
  /** 0 to 400, 100 is unchanged. */
  saturation: number;
  /** 1500 to 11500 kelvin, 6500 is unchanged. Lower is warmer. */
  temperature: number;
  /** One-click recolour, or `null` for none. */
  recolor: WeaveImageRecolor | null;
  /** Inverts the colours, after the recolour. */
  negate?: boolean;
  version: 1;
};

export type WeaveImagePixels = Uint8ClampedArray | Uint8Array;

export type WeaveImageAdjustmentsNormalized = {
  sharpness: number;
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  /** 0 none, 1 grayscale, 2 sepia, 3 washout, 4 tint */
  recolor: number;
  tint: [number, number, number];
  negate: boolean;
};

export type WeaveImageAdjustmentsConfig = {
  /** The most pixels an image can have to be rendered adjusted. */
  maxPixels: number;
  /** The longest side, in pixels, of the copy used by the live preview. */
  previewMaxSide: number;
};

export type WeaveImageAdjustedRenderOptions = {
  /**
   * The type of the file. When it is not given, the type of the original is
   * used (JPEG, PNG or WebP), and PNG for any other.
   */
  type?: 'image/jpeg' | 'image/png' | 'image/webp';
  /** From 0 to 1, for JPEG and WebP. 0.92 when it is not given. */
  quality?: number;
  /** Cancels the render, that then rejects with the cause `Cancelled`. */
  signal?: AbortSignal;
};

/** Whether an image can be adjusted, and why not when it cannot. */
export type WeaveImageCanAdjustResult =
  | { canAdjust: true }
  | {
      canAdjust: false;
      reason: WeaveImageAdjustmentErrorCause;
      message: string;
    };

export type WeaveImageAdjustmentErrorCause =
  | 'ImageTooLarge'
  | 'ErrorLoadingImage'
  | 'InvalidImage'
  | 'UnsupportedImageFormat'
  | 'RenderUnavailable'
  | 'RenderFailed'
  | 'InvalidImageNode'
  | 'Cancelled';
