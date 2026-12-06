import { PixelRatio, Platform, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

export type PosterCaptureResult = 'tmpfile' | 'data-uri' | 'base64';

export function capturePoster(view: View, width: number, height: number, result: PosterCaptureResult) {
  // iOS takes points and rasterizes at the screen scale. Android takes pixels.
  const scale = Platform.OS === 'ios' ? PixelRatio.get() : 1;
  return captureRef(view, { format: 'png', quality: 1, width: width / scale, height: height / scale, result });
}
