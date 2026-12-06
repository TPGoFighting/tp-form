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
      <LinearGradient colors={['#F2F3F6', '#F8F9FB', '#ECEEF2']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      <View style={[styles.paper, { margin: px(44), borderRadius: px(36), borderWidth: px(2) }]}>
        <View style={[styles.cover, { height: px(446), borderTopLeftRadius: px(34), borderTopRightRadius: px(34) }]}>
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
        <View style={[styles.content, { paddingHorizontal: px(52), paddingTop: px(22), paddingBottom: px(32), gap: px(18) }]}>
          <View style={{ gap: px(14) }}>
            <Text allowFontScaling={false} numberOfLines={2} style={[styles.title, { fontSize: px(titleSize), lineHeight: px(titleSize * 1.22) }]}>{share.cardTitle}</Text>
            <Text allowFontScaling={false} numberOfLines={3} style={[styles.description, { fontSize: px(23), lineHeight: px(32) }]}>{share.description}</Text>
            <View style={[styles.chips, { gap: px(10) }]}>
              {chips.map((chip) => (
                <View key={chip} style={[styles.chip, { paddingHorizontal: px(14), paddingVertical: px(6), borderRadius: px(18), borderWidth: px(1) }]}>
                  <Text allowFontScaling={false} style={[styles.chipText, { fontSize: px(18) }]}>{chip}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={[styles.qrSection, { paddingTop: px(28), borderTopWidth: px(2) }]}>
            <View style={[styles.qr, { borderRadius: px(26), width: px(266), height: px(266), borderWidth: px(2) }]}>
              <QRCode value={url} ecl="M" size={px(228)} color={colors.obsidian} backgroundColor={colors.surface} />
            </View>
            <Text allowFontScaling={false} style={[styles.caption, { fontSize: px(22), marginTop: px(17) }]}>微信扫码或长按识别填写</Text>
            <Text allowFontScaling={false} numberOfLines={1} style={[styles.url, { fontSize: px(16), marginTop: px(7) }]}>{url.replace(/^https?:\/\//i, '')}</Text>
          </View>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  paper: { flex: 1, backgroundColor: colors.surface, borderColor: 'rgba(17,19,24,0.08)', borderCurve: 'continuous', overflow: 'hidden' },
  cover: { backgroundColor: '#F2F3F6', overflow: 'hidden' },
  coverLabels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scrim: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  brand: { backgroundColor: colors.glass, borderCurve: 'continuous', flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  brandText: { fontWeight: '700', color: colors.ink, includeFontPadding: false },
  badge: { justifyContent: 'center', backgroundColor: colors.obsidian, borderCurve: 'continuous' },
  badgeText: { fontWeight: '700', color: colors.surface, includeFontPadding: false },
  content: { flex: 1, justifyContent: 'space-between' },
  title: { color: colors.ink, fontWeight: '700' },
  description: { color: colors.secondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { backgroundColor: '#F2F3F6', borderColor: '#E4E6EC', borderCurve: 'continuous' },
  chipText: { color: colors.secondary, fontWeight: '600', fontVariant: ['tabular-nums'], includeFontPadding: false },
  qrSection: { alignItems: 'center', borderColor: '#D8DCE3', borderStyle: 'dashed' },
  qr: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderColor: '#D8DCE3', borderCurve: 'continuous' },
  caption: { color: colors.ink, fontWeight: '600', includeFontPadding: false },
  url: { color: colors.muted, textAlign: 'center', width: '100%', includeFontPadding: false },
});
