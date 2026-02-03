import React, { useState } from 'react';
import { Image, ImageStyle, ViewStyle } from 'react-native';

interface ProductImageProps {
  uri: string | undefined | null;
  placeholder?: string;
  style?: ImageStyle;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'repeat' | 'center';
}

/**
 * Renders a product image with fallback to placeholder when URI is empty or load fails.
 * Fixes blank screen when API image URL is wrong or image fails to load.
 */
export function ProductImage({ uri, placeholder = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400', style, resizeMode = 'cover' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const effectiveUri = (uri && !failed ? uri : placeholder) || placeholder;
  return (
    <Image
      source={{ uri: effectiveUri }}
      style={style}
      resizeMode={resizeMode}
      onError={() => setFailed(true)}
    />
  );
}
