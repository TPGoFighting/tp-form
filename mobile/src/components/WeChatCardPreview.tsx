import { useState } from 'react';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { brandImages, shareCovers } from '../lib/assets';
import { resolveFormShareMeta, type ResolvedShareMeta } from '../shared/shareMeta';
import type { FormSchema } from '../shared/schema';
import { DEFAULT_API_URL } from '../stores/devModeStore';
import { colors, hairlineWidth, shadows } from '../theme/tokens';

export type SharePreviewSource = { meta: ResolvedShareMeta; schema?: never } | { schema: FormSchema; meta?: never };

export function WeChatCardPreview({ schema, meta, origin = DEFAULT_API_URL, variant = 'square', usePublishedImage = false, style }: SharePreviewSource & {
  origin?: string;
  variant?: 'square' | 'wide';
  usePublishedImage?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const share = meta ?? resolveFormShareMeta(schema!, origin);
  const images = shareCovers[share.coverKey];
  const [unavailableUrl, setUnavailableUrl] = useState('');
  const useLiveImage = usePublishedImage && unavailableUrl !== share.ogImageUrl;
  if (variant === 'wide') {
    return (
      <View style={[styles.frame, styles.wide, style]}>
        <Image source={useLiveImage ? share.ogImageUrl : images.wide} contentFit="cover" style={StyleSheet.absoluteFill}
          onError={useLiveImage ? () => setUnavailableUrl(share.ogImageUrl) : undefined} />
        {!useLiveImage && (
          <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.98)']} style={styles.overlay}>
            <Text numberOfLines={1} style={styles.brand}>TP Form · {share.badge}</Text>
            <Text numberOfLines={2} style={styles.title}>{share.cardTitle}</Text>
            <Text numberOfLines={1} style={styles.description}>{share.description}</Text>
          </LinearGradient>
        )}
      </View>
    );
  }
  return (
    <View style={[styles.frame, styles.message, style]}>
      <Text numberOfLines={2} style={styles.title}>{share.cardTitle}</Text>
      <View style={styles.body}>
        <Text numberOfLines={3} style={[styles.description, styles.summary]}>{share.description}</Text>
        <Image source={images.square} contentFit="cover" style={styles.thumb} />
      </View>
      <View style={styles.footer}>
        <Image source={brandImages.appIcon} contentFit="cover" style={styles.icon} />
        <Text numberOfLines={1} style={styles.brand}>TP Form · {share.badge}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { ...shadows.ceramic, borderWidth: hairlineWidth, borderColor: colors.hairline, borderRadius: 14, borderCurve: 'continuous', backgroundColor: colors.surface, overflow: 'hidden', width: '100%' },
  message: { padding: 11, gap: 6 },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  description: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  summary: { flex: 1 },
  body: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  thumb: { width: 48, height: 48, borderRadius: 6, borderCurve: 'continuous', backgroundColor: colors.stage },
  footer: { borderTopWidth: hairlineWidth, borderColor: colors.hairline, flexDirection: 'row', alignItems: 'center', gap: 5, paddingTop: 6 },
  icon: { width: 14, height: 14, borderRadius: 4, borderCurve: 'continuous' },
  brand: { fontSize: 10, fontWeight: '600', color: colors.secondary, flexShrink: 1 },
  wide: { aspectRatio: 1200 / 630, justifyContent: 'flex-end' },
  overlay: { paddingHorizontal: 12, paddingTop: 20, paddingBottom: 9, gap: 2 },
});
