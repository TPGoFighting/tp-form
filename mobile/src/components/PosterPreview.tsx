import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { capturePoster, type PosterCaptureResult } from '../lib/capturePoster';
import { brandImages, shareCovers } from '../lib/assets';
import { resolveFormShareMeta } from '../shared/shareMeta';
import { DEFAULT_API_URL } from '../stores/devModeStore';
import { colors } from '../theme/tokens';
import type { SharePreviewSource } from './WeChatCardPreview';

export const POSTER_WIDTH = 750;
export const POSTER_HEIGHT = 1200;

export interface PosterPreviewHandle {
  capture: (result?: PosterCaptureResult) => Promise<string>;
}

export const PosterPreview = forwardRef<PosterPreviewHandle, SharePreviewSource & {
  origin?: string; shareUrl?: string; width?: number; encrypted?: boolean; onReady?: () => void;
}>(function PosterPreview({ schema, meta, origin = DEFAULT_API_URL, shareUrl, width = 300, encrypted, onReady }, ref) {
  const share = meta ?? resolveFormShareMeta(schema!, origin);
  const url = shareUrl || share.canonicalUrl;
  const isEncrypted = encrypted ?? schema?.security.e2eeEnabled;
  const node = useRef<View>(null);
  const [loaded, setLoaded] = useState('');
  const scale = width / POSTER_WIDTH;
  const px = (value: number) => value * scale;
  const titleSize = share.cardTitle.length <= 12 ? 44 : share.cardTitle.length <= 22 ? 38 : 34;
  const chips = [
    share.questionCount ? `共 ${share.questionCount} 项` : '在线表单',
    `约 ${share.estimatedMinutes} 分钟`,
    ...(isEncrypted ? ['端到端加密'] : []),
  ];

  useImperativeHandle(ref, () => ({
    capture: async (result = Platform.OS === 'web' ? 'data-uri' : 'tmpfile') => {
      if (!node.current || loaded !== share.coverKey) throw new Error('海报正在加载');
      return capturePoster(node.current, POSTER_WIDTH, POSTER_HEIGHT, result);
    },
  }), [loaded, share.coverKey]);

  return (
    <View ref={node} collapsable={false} style={{ width, height: px(POSTER_HEIGHT) }} accessibilityLabel={`${share.cardTitle} 分享海报`}>
      <LinearGradient colors={['#E8F0FB', '#F2F7FE', '#E2ECF9']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      <View style={[styles.paper, { margin: px(44), borderRadius: px(36), borderWidth: px(2) }]}>
        <View style={[styles.cover, { height: px(388), borderTopLeftRadius: px(34), borderTopRightRadius: px(34) }]}>
          <Image
            key={share.coverKey}
            source={shareCovers[share.coverKey].wide}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
            onLoad={() => { setLoaded(share.coverKey); onReady?.(); }}
          />
          <LinearGradient colors={['rgba(255,255,255,0)', colors.surface]} style={[styles.scrim, { height: px(135) }]} />
          <View style={[styles.coverLabels, { padding: px(28), gap: px(10) }]}>
            <View style={[styles.brand, { borderRadius: px(23), height: px(46), paddingHorizontal: px(13), gap: px(9) }]}>
              <Image source={brandImages.appIcon} style={{ width: px(28), height: px(28), borderRadius: px(7) }} />
              <Text allowFontScaling={false} style={[styles.brandText, { fontSize: px(18) }]}>TP Form</Text>
            </View>
            <View style={[styles.badge, { borderRadius: px(23), minHeight: px(46), paddingHorizontal: px(18) }]}>
              <Text allowFontScaling={false} style={[styles.badgeText, { fontSize: px(18) }]}>{share.badge}</Text>
            </View>
          </View>
        </View>
        <View style={{ paddingHorizontal: px(52), paddingTop: px(13), gap: px(13) }}>
          <Text allowFontScaling={false} numberOfLines={2} style={[styles.title, { fontSize: px(titleSize), lineHeight: px(titleSize * 1.22) }]}>{share.cardTitle}</Text>
          <Text allowFontScaling={false} numberOfLines={3} style={[styles.description, { fontSize: px(23), lineHeight: px(32) }]}>{share.description}</Text>
          <View style={[styles.chips, { gap: px(10) }]}>
            {chips.map((chip) => (
              <View key={chip} style={[styles.chip, { paddingHorizontal: px(12), paddingVertical: px(5), borderRadius: px(18), borderWidth: px(1) }]}>
                <Text allowFontScaling={false} style={[styles.chipText, { fontSize: px(18) }]}>{chip}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={[styles.qrSection, { left: px(52), right: px(52), bottom: px(23), height: px(380), paddingTop: px(22), borderTopWidth: px(2) }]}>
          <View style={[styles.qr, { borderRadius: px(26), width: px(249), height: px(249), borderWidth: px(2) }]}>
            <QRCode value={url} ecl="M" size={px(212)} color={colors.obsidianPressed} backgroundColor={colors.surface} />
          </View>
          <Text allowFontScaling={false} style={[styles.caption, { fontSize: px(22), marginTop: px(17) }]}>微信扫码或长按识别填写</Text>
          <Text allowFontScaling={false} numberOfLines={1} style={[styles.url, { fontSize: px(16), marginTop: px(7) }]}>{url.replace(/^https?:\/\//i, '')}</Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  paper: { flex: 1, backgroundColor: colors.surface, borderColor: colors.iceBorder },
  cover: { backgroundColor: colors.sapphireWash, overflow: 'hidden' },
  coverLabels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scrim: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  brand: { backgroundColor: colors.glass, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  brandText: { fontWeight: '700', color: colors.ink },
  badge: { justifyContent: 'center', backgroundColor: colors.sapphire },
  badgeText: { fontWeight: '700', color: colors.surface },
  title: { color: colors.ink, fontWeight: '700' },
  description: { color: colors.secondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { backgroundColor: colors.sapphireWash, borderColor: colors.iceBorder },
  chipText: { color: colors.sapphire, fontWeight: '600', fontVariant: ['tabular-nums'] },
  qrSection: { position: 'absolute', alignItems: 'center', borderColor: colors.iceBorder, borderStyle: 'dashed' },
  qr: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderColor: colors.iceBorder },
  caption: { color: colors.ink, fontWeight: '600' },
  url: { color: colors.muted, textAlign: 'center', width: '100%' },
});
