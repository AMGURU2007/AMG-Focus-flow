/**
 * Expo CNG Config Plugin for Pure-Java LiteRT-LM (`litertlm-android`).
 * - React Native autolinking links `modules/litert-lm` (`LiteRtLmPackage`) via `package.json`.
 * - `litertlm-android:0.21.0` is declared `runtimeOnly` inside `modules/litert-lm/android/build.gradle`
 *   so its Kotlin 2.4.0 metadata jars are packaged in the APK runtime but never enter `:app:compileReleaseKotlin`.
 * - Forces `org.jetbrains.kotlin:kotlin-stdlib*` & `kotlin-reflect` to `rootProject.ext.kotlinVersion` (2.2.0)
 *   across all subprojects.
 * - Adds optional OpenCL / Mali / Vulkan `<uses-native-library>` manifest entries.
 */
const {
  withAndroidManifest,
  withProjectBuildGradle,
} = require('@expo/config-plugins');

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

function addKotlinResolutionStrategy(projectGradle) {
  if (projectGradle.includes('Prevent transitive Kotlin 2.4.0 metadata clash')) {
    return projectGradle;
  }
  const block = `
allprojects {
  configurations.all {
    resolutionStrategy {
      eachDependency { details ->
        if (details.requested.group == 'org.jetbrains.kotlin' &&
            (details.requested.name.startsWith('kotlin-stdlib') || details.requested.name == 'kotlin-reflect')) {
          def targetVer = rootProject.ext.has('kotlinVersion') ? rootProject.ext.get('kotlinVersion') : '2.2.0'
          details.useVersion targetVer
          details.because 'Prevent transitive Kotlin 2.4.0 metadata clash with Expo Kotlin 2.2.0 compiler'
        }
      }
    }
  }
}
`;
  return `${projectGradle}\n${block}`;
}

module.exports = function withLiteRtLm(config) {
  let next = withAndroidManifest(config, (cfg) => {
    cfg.modResults = addNativeLibraries(cfg.modResults);
    return cfg;
  });

  next = withProjectBuildGradle(next, (cfg) => {
    if (cfg.modResults?.contents) {
      cfg.modResults.contents = addKotlinResolutionStrategy(cfg.modResults.contents);
    }
    return cfg;
  });

  return next;
};
