// Ad-hoc signs the macOS app when no Developer ID certificate is configured.
// Apple Silicon refuses to run unsigned code, so this keeps the build usable
// until the app is signed and notarized with a real certificate.
const { execFileSync } = require('node:child_process')

module.exports = async function adHocSign({ app }) {
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' })
}
