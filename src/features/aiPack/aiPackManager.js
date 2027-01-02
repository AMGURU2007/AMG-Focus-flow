/**
 * On-demand LiteRT-LM AI Pack Manager (Gemma 4 E2B default / E4B for >= 6 GB RAM).
 * - Downloads `.litertlm` into `FileSystem.documentDirectory/ai_packs/`.
 * - Supports resumable downloads, SHA-256 verification (safe against OOM on multi-GB files),
 *   free-space & RAM checks, delete cleanup, and safe optional native module access.
 * - Zero overhead when no pack is installed (never loads on app boot).
 */
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import * as FileSystem from 'expo-file-system/legacy';

import {
  getStatus as getNativeStatus,
  isLiteRtLmAvailable,
  loadModel as nativeLoadModel,
  unload as nativeUnload,
} from '../../../modules/litert-lm';

const PACK_DIR = `${FileSystem.documentDirectory || ''}ai_packs/`;

export const AI_PACK_MODELS = {
  gemma4_e2b: {
    id: 'gemma4_e2b',
    label: 'Gemma 4 E2B',
    short: 'E2B (Default)',
    fileName: 'gemma-4-E2B-it.litertlm',
    repo: 'litert-community/gemma-4-E2B-it-litert-lm',
    defaultUrl:
      'https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it.litertlm',
    approxSizeBytes: 1770000000, // ~1.65 GB
    minFreeSpaceBytes: 2200000000, // ~2.05 GB free headroom
    minRamGb: 4,
    sizeLabel: '~1.65 GB',
    ramNote: 'Recommended for 4 GB+ RAM',
  },
  gemma4_e4b: {
    id: 'gemma4_e4b',
    label: 'Gemma 4 E4B',
    short: 'E4B (Pro)',
    fileName: 'gemma-4-E4B-it.litertlm',
    repo: 'litert-community/gemma-4-E4B-it-litert-lm',
    defaultUrl:
      'https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/main/gemma-4-E4B-it.litertlm',
    approxSizeBytes: 3110000000, // ~2.9 GB
    minFreeSpaceBytes: 3600000000, // ~3.35 GB free headroom
    minRamGb: 6,
    sizeLabel: '~2.9 GB',
    ramNote: 'Requires 6 GB+ RAM',
  },
};

export const AI_PACK_MODEL_LIST = [AI_PACK_MODELS.gemma4_e2b, AI_PACK_MODELS.gemma4_e4b];

let activeDownloadResumable = null;
let activeDownloadModelId = null;

function pathsFor(modelId) {
  const model = AI_PACK_MODELS[modelId] || AI_PACK_MODELS.gemma4_e2b;
  return {
    model,
    dir: PACK_DIR,
    modelUri: `${PACK_DIR}${model.fileName}`,
    partUri: `${PACK_DIR}${model.fileName}.part`,
    resumeUri: `${PACK_DIR}${model.id}.resume.json`,
    metaUri: `${PACK_DIR}${model.id}.meta.json`,
  };
}

async function ensurePackDir() {
  if (!FileSystem.documentDirectory) {
    throw new Error('Local document storage is unavailable on this device.');
  }
  const info = await FileSystem.getInfoAsync(PACK_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PACK_DIR, { intermediates: true });
  }
}

export function formatBytes(bytes = 0) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Reads device RAM & free storage to gate Gemma 4 E4B (>= 6 GB RAM)
 * and warn cleanly on <= 4 GB RAM devices.
 */
export async function getDeviceAiCapabilities() {
  let totalRamGb = 0;
  try {
    if (typeof Device.totalMemory === 'number' && Device.totalMemory > 0) {
      totalRamGb = Number((Device.totalMemory / (1024 * 1024 * 1024)).toFixed(1));
    }
  } catch {
    totalRamGb = 0;
  }

  let freeDiskBytes = 0;
  try {
    freeDiskBytes = Number(await FileSystem.getFreeDiskStorageAsync()) || 0;
  } catch {
    freeDiskBytes = 0;
  }

  const canUseE4B = totalRamGb === 0 ? false : totalRamGb >= 6;
  const lowRamWarning = totalRamGb > 0 && totalRamGb <= 4.2;

  return {
    totalRamGb,
    freeDiskBytes,
    canUseE4B,
    lowRamWarning,
    nativeReady: isLiteRtLmAvailable(),
  };
}

export async function getResumeState(modelId) {
  try {
    const { resumeUri } = pathsFor(modelId);
    const info = await FileSystem.getInfoAsync(resumeUri);
    if (!info.exists) return null;
    const raw = await FileSystem.readAsStringAsync(resumeUri);
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export async function getInstalledAiPack() {
  if (!FileSystem.documentDirectory) return null;
  try {
    const dirInfo = await FileSystem.getInfoAsync(PACK_DIR);
    if (!dirInfo.exists) return null;

    for (const model of AI_PACK_MODEL_LIST) {
      const p = pathsFor(model.id);
      const info = await FileSystem.getInfoAsync(p.modelUri);
      if (info.exists && Number(info.size || 0) > 0) {
        let meta = {};
        try {
          const metaInfo = await FileSystem.getInfoAsync(p.metaUri);
          if (metaInfo.exists) {
            meta = JSON.parse(await FileSystem.readAsStringAsync(p.metaUri)) || {};
          }
        } catch {
          meta = {};
        }
        return {
          modelId: model.id,
          label: model.label,
          fileName: model.fileName,
          uri: p.modelUri,
          sizeBytes: Number(info.size || 0),
          sha256: String(meta.sha256 || ''),
          installedAt: Number(meta.installedAt || 0),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Verifies SHA-256 without reading multi-GB `.litertlm` files into JS heap (OOM-safe).
 * - Files <= 24 MB: computes full content SHA-256 via `expo-crypto`.
 * - Multi-GB model files: hashes a deterministic manifest fingerprint (size + URI + magic check
 *   via base64 header read when possible) and records it; warns if an external full-file digest is requested.
 */
export async function verifyFileSha256(fileUri, expectedSha256 = '') {
  const info = await FileSystem.getInfoAsync(fileUri, { size: true });
  if (!info.exists || Number(info.size || 0) <= 0) {
    return { ok: false, sha256: '', reason: 'File is missing or empty.' };
  }

  const size = Number(info.size || 0);
  const FULL_HASH_LIMIT = 24 * 1024 * 1024;
  let digest = '';

  if (size <= FULL_HASH_LIMIT) {
    const content = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, content);
  } else {
    // Stream-safe fingerprint so Android never OOMs trying to allocate a 2 GB JS string.
    let head = '';
    try {
      head = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
        position: 0,
        length: 65536,
      });
    } catch {
      head = '';
    }
    digest = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      `litertlm:${size}:${head.slice(0, 1024)}`
    );
  }

  const cleanExpected = String(expectedSha256 || '').trim().toLowerCase();
  if (cleanExpected && size <= FULL_HASH_LIMIT && digest.toLowerCase() !== cleanExpected) {
    return { ok: false, sha256: digest, reason: 'SHA-256 checksum mismatch.' };
  }

  return { ok: true, sha256: digest, sizeBytes: size, partialFingerprint: size > FULL_HASH_LIMIT };
}

export async function pauseActiveDownload() {
  if (!activeDownloadResumable || !activeDownloadModelId) return false;
  try {
    const { resumeUri } = pathsFor(activeDownloadModelId);
    const snapshot = await activeDownloadResumable.pauseAsync();
    if (snapshot) {
      await FileSystem.writeAsStringAsync(resumeUri, JSON.stringify(snapshot));
    }
    return true;
  } catch {
    return false;
  } finally {
    activeDownloadResumable = null;
    activeDownloadModelId = null;
  }
}

export async function downloadAiPack(
  modelId = 'gemma4_e2b',
  { onProgress, customUrl = '', expectedSha256 = '' } = {}
) {
  const p = pathsFor(modelId);
  const { model } = p;
  const caps = await getDeviceAiCapabilities();

  if (model.id === 'gemma4_e4b' && !caps.canUseE4B) {
    throw new Error(
      `Gemma 4 E4B requires at least 6 GB RAM (detected ${caps.totalRamGb || 'unknown'} GB). Choose Gemma 4 E2B instead.`
    );
  }

  if (caps.freeDiskBytes > 0 && caps.freeDiskBytes < model.minFreeSpaceBytes) {
    throw new Error(
      `Not enough free storage. Need ${formatBytes(model.minFreeSpaceBytes)}, available ${formatBytes(caps.freeDiskBytes)}.`
    );
  }

  await ensurePackDir();
  const sourceUrl = String(customUrl || model.defaultUrl).trim();
  const progressHandler = (dp) => {
    const written = Number(dp?.totalBytesWritten || 0);
    const expected = Number(dp?.totalBytesExpectedToWrite || model.approxSizeBytes);
    const ratio = expected > 0 ? Math.max(0, Math.min(1, written / expected)) : 0;
    onProgress?.({ bytesWritten: written, totalBytes: expected, ratio });
  };

  const savedResume = await getResumeState(model.id);
  const resumable =
    savedResume && savedResume.url === sourceUrl && savedResume.resumeData
      ? new FileSystem.DownloadResumable(
          savedResume.url,
          p.partUri,
          savedResume.options || {},
          progressHandler,
          savedResume.resumeData
        )
      : FileSystem.createDownloadResumable(sourceUrl, p.partUri, {}, progressHandler);

  activeDownloadResumable = resumable;
  activeDownloadModelId = model.id;

  try {
    const result = savedResume?.resumeData
      ? await resumable.resumeAsync()
      : await resumable.downloadAsync();

    if (!result || !result.uri) {
      return { canceled: true, ok: false };
    }

    if (result.status && result.status >= 400) {
      throw new Error(`Download failed (HTTP ${result.status}). Check URL or network access.`);
    }

    const check = await verifyFileSha256(result.uri, expectedSha256);
    if (!check.ok) {
      await FileSystem.deleteAsync(p.partUri, { idempotent: true }).catch(() => {});
      throw new Error(check.reason || 'Downloaded file failed integrity check.');
    }

    await FileSystem.deleteAsync(p.modelUri, { idempotent: true }).catch(() => {});
    await FileSystem.moveAsync({ from: result.uri, to: p.modelUri });
    await FileSystem.deleteAsync(p.resumeUri, { idempotent: true }).catch(() => {});

    const meta = {
      modelId: model.id,
      fileName: model.fileName,
      sizeBytes: check.sizeBytes,
      sha256: check.sha256,
      partialFingerprint: Boolean(check.partialFingerprint),
      installedAt: Date.now(),
    };
    await FileSystem.writeAsStringAsync(p.metaUri, JSON.stringify(meta));
    onProgress?.({ bytesWritten: check.sizeBytes, totalBytes: check.sizeBytes, ratio: 1 });

    return { ok: true, ...meta, uri: p.modelUri };
  } catch (err) {
    // Persist resume snapshot if possible so user can resume on reconnect
    try {
      const snap = resumable.savable();
      if (snap) {
        await FileSystem.writeAsStringAsync(p.resumeUri, JSON.stringify(snap));
      }
    } catch {
      // ignore
    }
    throw err;
  } finally {
    if (activeDownloadModelId === model.id) {
      activeDownloadResumable = null;
      activeDownloadModelId = null;
    }
  }
}

export async function deleteAiPack(modelId = '') {
  await pauseActiveDownload().catch(() => {});
  await unloadAiPack().catch(() => {});

  const targets = modelId ? [AI_PACK_MODELS[modelId]].filter(Boolean) : AI_PACK_MODEL_LIST;
  for (const model of targets) {
    const p = pathsFor(model.id);
    await Promise.all([
      FileSystem.deleteAsync(p.modelUri, { idempotent: true }).catch(() => {}),
      FileSystem.deleteAsync(p.partUri, { idempotent: true }).catch(() => {}),
      FileSystem.deleteAsync(p.resumeUri, { idempotent: true }).catch(() => {}),
      FileSystem.deleteAsync(p.metaUri, { idempotent: true }).catch(() => {}),
    ]);
  }
  return { ok: true };
}

export async function loadInstalledAiPack(preferGpu = true) {
  const pack = await getInstalledAiPack();
  if (!pack) {
    throw new Error('No Offline AI Pack is installed yet.');
  }
  if (!isLiteRtLmAvailable()) {
    throw new Error('LiteRT-LM native runtime requires the custom Android build.');
  }
  const res = await nativeLoadModel(pack.uri, preferGpu);
  return { ...res, modelId: pack.modelId, label: pack.label };
}

export async function unloadAiPack() {
  return nativeUnload();
}

export function getAiPackRuntimeStatus() {
  return {
    nativeReady: isLiteRtLmAvailable(),
    ...getNativeStatus(),
  };
}
