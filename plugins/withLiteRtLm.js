/**
 * Expo CNG Config Plugin for LiteRT-LM (`litertlm-android`).
 * - Adds Gradle dependency inside `app/build.gradle` (idempotent).
 * - Adds optional OpenCL / Mali / Vulkan `<uses-native-library>` manifest entries
 *   so GPU acceleration works cleanly across Android devices without blocking CPU fallback.
 */
const { withAndroidManifest, withAppBuildGradle } = require('@expo/config-plugins');

const LITERTLM_DEP = 'com.google.ai.edge.litertlm:litertlm-android:latest.release';
const NATIVE_LIBS = ['libOpenCL.so', 'libGLES_mali.so', 'libvulkan.so'];

function addNativeLibraries(androidManifest) {
  const manifest = androidManifest.manifest || {};
  const app = manifest.application?.[0];
  if (!app) return androidManifest;

  if (!Array.isArray(app['uses-native-library'])) {
    app['uses-native-library'] = [];
  }

  for (const libName of NATIVE_LIBS) {
    const exists = app['uses-native-library'].some(
      (entry) => entry?.$?.['android:name'] === libName
    );
    if (!exists) {
      app['uses-native-library'].push({
        $: {
          'android:name': libName,
          'android:required': 'false',
        },
      });
    }
  }
  return androidManifest;
}

function addGradleDependency(buildGradle) {
  if (buildGradle.includes('com.google.ai.edge.litertlm:litertlm-android')) {
    return buildGradle;
  }
  const line = `    implementation("${LITERTLM_DEP}")`;
  if (/dependencies\s*\{/.test(buildGradle)) {
    return buildGradle.replace(/dependencies\s*\{/, (match) => `${match}\n${line}`);
  }
  return `${buildGradle}\ndependencies {\n${line}\n}\n`;
}

module.exports = function withLiteRtLm(config) {
  let next = withAndroidManifest(config, (cfg) => {
    cfg.modResults = addNativeLibraries(cfg.modResults);
    return cfg;
  });

  next = withAppBuildGradle(next, (cfg) => {
    if (cfg.modResults?.contents) {
      cfg.modResults.contents = addGradleDependency(cfg.modResults.contents);
    }
    return cfg;
  });

  return next;
};
