/**
 * Expo CNG Config Plugin for Pure-Java LiteRT-LM (`litertlm-android`).
 * - Includes local `:litert-lm` library project in `settings.gradle`.
 * - Adds `implementation project(':litert-lm')` and pinned `litertlm-android:0.21.0` in `app/build.gradle`.
 * - Forces `org.jetbrains.kotlin:kotlin-stdlib*` & `kotlin-reflect` to `rootProject.ext.kotlinVersion` (2.2.0)
 *   across all subprojects so transitive 2.4.0 metadata never clashes with Expo's Kotlin compiler.
 * - Registers `LiteRtLmPackage` in `MainApplication` via CNG.
 * - Adds optional OpenCL / Mali / Vulkan `<uses-native-library>` manifest entries.
 */
const {
  withAndroidManifest,
  withAppBuildGradle,
  withMainApplication,
  withProjectBuildGradle,
  withSettingsGradle,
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

function addSettingsInclude(contents) {
  if (contents.includes("include ':litert-lm'") || contents.includes('include(":litert-lm")')) {
    return contents;
  }
  return (
    contents +
    "\ninclude ':litert-lm'\n" +
    "project(':litert-lm').projectDir = new File(rootProject.projectDir, '../modules/litert-lm/android')\n"
  );
}

function addAppGradleDependencies(buildGradle) {
  let out = buildGradle;
  const projectDep = "    implementation project(':litert-lm')";
  const litertDep =
    `    implementation("com.google.ai.edge.litertlm:litertlm-android:${LITERTLM_VERSION}") {\n` +
    `        exclude group: 'org.jetbrains.kotlin', module: 'kotlin-stdlib'\n` +
    `        exclude group: 'org.jetbrains.kotlin', module: 'kotlin-stdlib-jdk7'\n` +
    `        exclude group: 'org.jetbrains.kotlin', module: 'kotlin-stdlib-jdk8'\n` +
    `        exclude group: 'org.jetbrains.kotlin', module: 'kotlin-reflect'\n` +
    `    }`;

  const additions = [];
  if (!out.includes("project(':litert-lm')")) {
    additions.push(projectDep);
  }
  if (!out.includes('com.google.ai.edge.litertlm:litertlm-android')) {
    additions.push(litertDep);
  }
  if (additions.length === 0) return out;

  const block = additions.join('\n');
  if (/dependencies\s*\{/.test(out)) {
    return out.replace(/dependencies\s*\{/, (match) => `${match}\n${block}`);
  }
  return `${out}\ndependencies {\n${block}\n}\n`;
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

function registerLiteRtLmPackage(mainAppContents, language) {
  let out = mainAppContents;
  const importLine =
    language === 'kt'
      ? 'import expo.modules.litertlm.LiteRtLmPackage'
      : 'import expo.modules.litertlm.LiteRtLmPackage;';

  if (!out.includes('expo.modules.litertlm.LiteRtLmPackage')) {
    out = out.replace(/(package\s+[^\n]+\n)/, `$1${importLine}\n`);
  }

  if (!out.includes('LiteRtLmPackage()')) {
    if (language === 'kt') {
      if (out.includes('PackageList(this).packages.apply {')) {
        out = out.replace(
          'PackageList(this).packages.apply {',
          'PackageList(this).packages.apply {\n              add(LiteRtLmPackage())'
        );
      } else if (/override fun getPackages\(\)/.test(out)) {
        out = out.replace(
          /return PackageList\(this\)\.packages/,
          'return PackageList(this).packages.apply { add(LiteRtLmPackage()) }'
        );
      }
    } else {
      if (out.includes('new PackageList(this).getPackages();')) {
        out = out.replace(
          'List<ReactPackage> packages = new PackageList(this).getPackages();',
          'List<ReactPackage> packages = new PackageList(this).getPackages();\n      packages.add(new LiteRtLmPackage());'
        );
      }
    }
  }
  return out;
}

module.exports = function withLiteRtLm(config) {
  let next = withAndroidManifest(config, (cfg) => {
    cfg.modResults = addNativeLibraries(cfg.modResults);
    return cfg;
  });

  next = withSettingsGradle(next, (cfg) => {
    if (cfg.modResults?.contents) {
      cfg.modResults.contents = addSettingsInclude(cfg.modResults.contents);
    }
    return cfg;
  });

  next = withAppBuildGradle(next, (cfg) => {
    if (cfg.modResults?.contents) {
      cfg.modResults.contents = addAppGradleDependencies(cfg.modResults.contents);
    }
    return cfg;
  });

  next = withProjectBuildGradle(next, (cfg) => {
    if (cfg.modResults?.contents) {
      cfg.modResults.contents = addKotlinResolutionStrategy(cfg.modResults.contents);
    }
    return cfg;
  });

  next = withMainApplication(next, (cfg) => {
    if (cfg.modResults?.contents) {
      cfg.modResults.contents = registerLiteRtLmPackage(
        cfg.modResults.contents,
        cfg.modResults.language || 'kt'
      );
    }
    return cfg;
  });

  return next;
};
