/**
 * Smart Photo Crop locked to the exact aspect ratio of the selected widget size.
 * Extracted from WidgetStudioScreen.js so both V2 and legacy share one implementation.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { getWidgetSizeSpec } from './widgetSizeSpecs';

export async function pickAndCropWidgetPhoto(sizeSpecOrId) {
  const sizeMeta =
    sizeSpecOrId && sizeSpecOrId.aspect && sizeSpecOrId.targetPx
      ? sizeSpecOrId
      : getWidgetSizeSpec(sizeSpecOrId);

  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    return { permissionDenied: true, canceled: true, uri: '' };
  }

  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: sizeMeta.aspect, // Locked: 2x1=[2,1], 4x2=[2,1], 4x3=[4,3], 2x2=[1,1]
    quality: 0.82,
  });

  if (res.canceled || !res.assets?.[0]?.uri) {
    return { canceled: true, uri: '' };
  }

  let finalUri = res.assets[0].uri;
  const pickedW = Number(res.assets[0].width) || 0;
  const pickedH = Number(res.assets[0].height) || 0;
  const targetW = sizeMeta.targetPx.width;
  const targetH = sizeMeta.targetPx.height;
  const targetRatio = targetW / targetH;

  try {
    const ctx = ImageManipulator.manipulate(finalUri);
    if (pickedW > 0 && pickedH > 0) {
      const pickedRatio = pickedW / pickedH;
      if (Math.abs(pickedRatio - targetRatio) > 0.02) {
        if (pickedRatio > targetRatio) {
          const cropW = Math.round(pickedH * targetRatio);
          ctx.crop({
            originX: Math.max(0, Math.round((pickedW - cropW) / 2)),
            originY: 0,
            width: cropW,
            height: pickedH,
          });
        } else {
          const cropH = Math.round(pickedW / targetRatio);
          ctx.crop({
            originX: 0,
            originY: Math.max(0, Math.round((pickedH - cropH) / 2)),
            width: pickedW,
            height: cropH,
          });
        }
      }
    }
    const rendered = await ctx.resize({ width: targetW, height: targetH }).renderAsync();
    const saved = await rendered.saveAsync({
      compress: 0.82,
      format: SaveFormat.JPEG,
    });
    if (saved?.uri) finalUri = saved.uri;
  } catch {
    // Fallback to picker-cropped URI if manipulator fails
  }

  if (FileSystem.documentDirectory) {
    const dest = `${FileSystem.documentDirectory}widget_bg_${sizeMeta.id}_${Date.now()}.jpg`;
    try {
      await FileSystem.copyAsync({ from: finalUri, to: dest });
      finalUri = dest;
    } catch {
      // keep local URI
    }
  }

  return {
    canceled: false,
    uri: finalUri,
    width: targetW,
    height: targetH,
    aspect: sizeMeta.aspect,
    label: sizeMeta.label,
  };
}
