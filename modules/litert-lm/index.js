/**
 * Optional JS wrapper for the local `LiteRtLm` Expo native module.
 * Safe in Expo Go and core builds: never throws if native code is absent.
 */
import { requireOptionalNativeModule } from 'expo-modules-core';

const nativeLiteRtLm = requireOptionalNativeModule('LiteRtLm');

export function isLiteRtLmAvailable() {
  return Boolean(
    nativeLiteRtLm &&
      typeof nativeLiteRtLm.loadModel === 'function' &&
      typeof nativeLiteRtLm.generate === 'function' &&
      typeof nativeLiteRtLm.unload === 'function'
  );
}

export async function loadModel(modelPath, preferGpu = true) {
  if (!isLiteRtLmAvailable()) {
    throw new Error('LiteRT-LM native module is not available in this build.');
  }
  return nativeLiteRtLm.loadModel(String(modelPath || ''), Boolean(preferGpu));
}

export async function generate({ prompt, imagePath = '', maxTokens = 1024 } = {}) {
  if (!isLiteRtLmAvailable()) {
    throw new Error('LiteRT-LM native module is not available in this build.');
  }
  return nativeLiteRtLm.generate({
    prompt: String(prompt || ''),
    ...(imagePath ? { imagePath: String(imagePath) } : {}),
    maxTokens: Number(maxTokens) || 1024,
  });
}

export async function unload() {
  if (!isLiteRtLmAvailable()) {
    return { ok: true, backend: 'NONE' };
  }
  return nativeLiteRtLm.unload();
}

export function getStatus() {
  if (!nativeLiteRtLm || typeof nativeLiteRtLm.getStatus !== 'function') {
    return { loaded: false, backend: 'NONE', modelPath: '' };
  }
  try {
    return nativeLiteRtLm.getStatus();
  } catch {
    return { loaded: false, backend: 'NONE', modelPath: '' };
  }
}

export default {
  isLiteRtLmAvailable,
  loadModel,
  generate,
  unload,
  getStatus,
};
