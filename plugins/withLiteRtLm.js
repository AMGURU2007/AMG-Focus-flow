/**
 * Expo CNG Config Plugin for Pure-Java LiteRT-LM (`litertlm-android`).
 * - React Native autolinking automatically links `modules/litert-lm` (`LiteRtLmPackage`)
 *   via `modules/litert-lm/package.json` — no duplicate settings.gradle or MainApplication edits needed.
 * - Adds pinned `litertlm-android:0.21.0` in `app/build.gradle` excluding transitive Kotlin 2.4.0 libs.
 * - Forces `org.jetbrains.kotlin:kotlin-stdlib*` & `kotlin-reflect` to `rootProject.ext.kotlinVersion` (2.2.0)
 *   across all subprojects so 2.4.0 metadata cannot leak into other Expo modules.
 * - Adds optional OpenCL / Mali / Vulkan `<uses-native-library>` manifest entries.
 */
const {
  withAndroidManifest,
  withAppBuildGradle,
  withProjectBuildGradle,
} = require('@expo/config-plugins');

const LITERTLM_VERSION = '0.21.0';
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

function addAppGradleDependency(buildGradle) {
  if (buildGradle.includes('com.google.ai.edge.litertlm:litertlm-android')) {
    return buildGradle;
  }
  const litertDep =
    `    implementation("com.google.ai.edge.litertlm:litertlm-android:${LITERTLM_VERSION}") {\n` +
    `        exclude group: 'org.jetbrains.kotlin', module: 'kotlin-stdlib'\n` +
    `        exclude group: 'org.jetbrains.kotlin', module: 'kotlin-stdlib-jdk7'\n` +
    `        exclude group: 'org.jetbrains.kotlin', module: 'kotlin-stdlib-jdk8'\n` +
    `        exclude group: 'org.jetbrains.kotlin', module: 'kotlin-reflect'\n` +
    `    }`;

  if (/dependencies\s*\{/.test(buildGradle)) {
    return buildGradle.replace(/dependencies\s*\{/, (match) => `${match}\n${litertDep}`);
  }
  return `${buildGradle}\ndependencies {\n${litertDep}\n}\n`;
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

  next = withAppBuildGradle(next, (cfg) => {
    if (cfg.modResults?.contents) {
      cfg.modResults.contents = addAppGradleDependency(cfg.modResults.contents);
    }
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
