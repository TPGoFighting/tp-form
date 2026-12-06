import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { RotateCcw, Trash2 } from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Line, Path } from 'react-native-svg';
import { haptics } from '../lib/haptics';
import { colors, hairlineWidth } from '../theme/tokens';
import { IconCircleButton } from './UiPrimitives';

const canvasWidth = 600;
const canvasHeight = 240;
const strokeWidth = 4.8;
const svgPrefix = 'data:image/svg+xml;base64,';
const AnimatedPath = Animated.createAnimatedComponent(Path);

function asSvg(paths: string[]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${canvasWidth} ${canvasHeight}"><path fill="none" stroke="${colors.obsidian}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" d="${paths.join(' ')}"/></svg>`;
}

function restorePaths(value?: string | null) {
  // Only path data produced by this pad enters the SVG renderer.
  if (!value?.startsWith(svgPrefix)) return [];
  try {
    const path = atob(value.slice(svgPrefix.length)).match(/ d="([ML0-9. -]+)"\/><\/svg>$/)?.[1];
    return path?.split(/\s+(?=M)/) ?? [];
  } catch {
    return [];
  }
}

function webPng(svg: string) {
  return new Promise<string>((resolve, reject) => {
    const image = new window.Image();
    image.onerror = () => reject(new Error('无法导出签名'));
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvasWidth * 2;
      canvas.height = canvasHeight * 2;
      const context = canvas.getContext('2d');
      if (!context) { reject(new Error('无法导出签名')); return; }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/png'));
    };
    image.src = svg;
  });
}

export interface SignaturePadHandle {
  clear: () => void;
  undo: () => void;
  getDataUrl: (format?: 'svg' | 'png') => Promise<string | null>;
}

export const SignaturePad = forwardRef<SignaturePadHandle, {
  value?: string | null;
  onChange?: (dataUrl: string | null) => void;
  height?: number;
  disabled?: boolean;
}>(function SignaturePad({ value, onChange, height = 184, disabled = false }, forwardedRef) {
  const [strokes, setStrokes] = useState(() => restorePaths(value));
  const current = useRef(strokes);
  const sent = useRef(value);
  const changeRef = useRef(onChange);
  const svg = useRef<Svg>(null);
  const width = useSharedValue(1);
  const ink = useSharedValue('');
  const last = useSharedValue({ x: 0, y: 0 });
  changeRef.current = onChange;

  useEffect(() => {
    if (value !== undefined && value !== sent.current) {
      const restored = restorePaths(value);
      sent.current = value;
      current.current = restored;
      setStrokes(restored);
      ink.set('');
    }
  }, [ink, value]);

  const change = useMemo(() => (next: string[]) => {
    const dataUrl = next.length ? svgPrefix + btoa(asSvg(next)) : null;
    sent.current = dataUrl;
    current.current = next;
    setStrokes(next);
    changeRef.current?.(dataUrl);
  }, []);
  const commit = useMemo(() => (stroke: string) => {
    change([...current.current, stroke]);
  }, [change]);

  const clear = () => { ink.set(''); change([]); void haptics.selection(); };
  const undo = () => { ink.set(''); change(current.current.slice(0, -1)); void haptics.selection(); };

  useImperativeHandle(forwardedRef, () => ({
    clear,
    undo,
    getDataUrl: async (format = 'svg') => {
      if (!current.current.length) return null;
      const dataUrl = svgPrefix + btoa(asSvg(current.current));
      if (format === 'svg') return dataUrl;
      if (Platform.OS === 'web') return webPng(dataUrl);
      const target = svg.current;
      if (!target) return null;
      return new Promise<string>((resolve) => {
        target.toDataURL((base64) => resolve(`data:image/png;base64,${base64.replace(/\s/g, '')}`), {
          width: canvasWidth * 2, height: canvasHeight * 2,
        });
      });
    },
  }));

  const drag = useMemo(() => {
    const point = (x: number, y: number) => {
      'worklet';
      return {
        x: Math.round(Math.max(0, Math.min(canvasWidth, x * canvasWidth / width.get())) * 10) / 10,
        y: Math.round(Math.max(0, Math.min(canvasHeight, y * canvasHeight / height)) * 10) / 10,
      };
    };
    const begin = (x: number, y: number) => {
      'worklet';
      const next = point(x, y);
      last.set(next);
      ink.set(`M${next.x} ${next.y}L${next.x + 0.01} ${next.y}`);
    };
    const pan = Gesture.Pan().enabled(!disabled).minDistance(1).maxPointers(1)
      .onStart(({ x, y, translationX, translationY }) => begin(x - translationX, y - translationY))
      .onUpdate(({ x, y }) => {
        const next = point(x, y);
        const previous = last.get();
        if (Math.abs(next.x - previous.x) + Math.abs(next.y - previous.y) < 1) return;
        last.set(next);
        ink.set(`${ink.get()}L${next.x} ${next.y}`);
      })
      .onEnd((_event, success) => {
        if (success) scheduleOnRN(commit, ink.get());
        else ink.set('');
      });
    const tap = Gesture.Tap().enabled(!disabled)
      .onEnd(({ x, y }, success) => {
        if (!success) return;
        begin(x, y);
        scheduleOnRN(commit, ink.get());
      });
    return Gesture.Race(pan, tap);
  }, [commit, disabled, height, ink, last, width]);

  const drawing = useAnimatedProps(() => ({ d: ink.get() }));
  return (
    <View style={styles.root}>
      <GestureDetector gesture={drag} touchAction="none">
        <View collapsable={false} accessible accessibilityLabel="手写签名画布"
          onLayout={(event) => width.set(Math.max(1, event.nativeEvent.layout.width - 2 * hairlineWidth))} style={[styles.canvas, { height }]}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" viewBox="0 0 600 240" preserveAspectRatio="none">
              <Line x1={35} x2={565} y1={190} y2={190} stroke={colors.iceBorder} strokeDasharray="6 5" />
            </Svg>
          </View>
          <Svg ref={svg} width="100%" height="100%" viewBox="0 0 600 240" preserveAspectRatio="none">
            <Path d={strokes.join(' ')} stroke={colors.obsidian} strokeWidth={strokeWidth} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <AnimatedPath animatedProps={drawing} stroke={colors.obsidian} strokeWidth={strokeWidth} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </View>
      </GestureDetector>
      <View style={styles.actions}>
        <IconCircleButton label="撤销一笔" disabled={disabled || !strokes.length} onPress={undo}>
          <RotateCcw color={colors.secondary} size={17} />
        </IconCircleButton>
        <IconCircleButton label="清空签名" disabled={disabled || !strokes.length} onPress={clear}>
          <Trash2 color={colors.danger} size={17} />
        </IconCircleButton>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { gap: 8 },
  canvas: { width: '100%', borderRadius: 17, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: hairlineWidth, borderColor: colors.iceBorder },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
});
