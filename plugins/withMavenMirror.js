/**
 * Expo Config Plugin: withMavenMirror
 * Redirects Maven Central (`repo.maven.apache.org` / `repo1.maven.org`) to
 * Google's official Maven Central GCS mirror (`maven-central.storage-download.googleapis.com`)
 * to prevent `HTTP 429 Too Many Requests` failures on shared EAS cloud builders.
 */
const { withProjectBuildGradle } = require('expo/config-plugins');

const MIRROR_URL = 'https://maven-central.storage-download.googleapis.com/maven2/';
const MARKER = '// AMG_MAVEN_MIRROR_PATCH';

const BUILD_GRADLE_SNIPPET = `
${MARKER}
allprojects { proj ->
  proj.repositories.all { repo ->
    if (repo instanceof MavenArtifactRepository) {
      def s = repo.url.toString()
      if (s.contains('repo.maven.apache.org') || s.contains('repo1.maven.org')) {
        repo.url = proj.uri('${MIRROR_URL}')
      }
    }
  }
}
`;

module.exports = function withMavenMirror(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) {
      cfg.modResults.contents = `${cfg.modResults.contents}\n${BUILD_GRADLE_SNIPPET}\n`;
    }
    return cfg;
  });
};
