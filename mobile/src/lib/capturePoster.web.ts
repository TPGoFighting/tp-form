import html2canvas from 'html2canvas';
import type { View } from 'react-native';
import type { PosterCaptureResult } from './capturePoster';

export async function capturePoster(view: View, width: number, height: number, result: PosterCaptureResult) {
  const element = view as unknown as HTMLElement;
  const bounds = element.getBoundingClientRect();
  if (!bounds.width || !bounds.height) throw new Error('海报尚未显示');
  const rendered = await html2canvas(element, {
    scale: width / bounds.width,
    width: bounds.width,
    height: bounds.height,
    backgroundColor: '#EEF3FA',
    logging: false,
  });
  let canvas = rendered;
  if (rendered.width !== width || rendered.height !== height) {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('无法导出海报');
    context.drawImage(rendered, 0, 0, width, height);
  }
  const dataUrl = canvas.toDataURL('image/png');
  return result === 'base64' ? dataUrl.slice(dataUrl.indexOf(',') + 1) : dataUrl;
}
