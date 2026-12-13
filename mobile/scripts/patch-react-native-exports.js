const fs = require('fs');
const path = require('path');

const packagePath = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native',
  'package.json'
);

if (!fs.existsSync(packagePath)) {
  process.exit(0);
}

const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
packageJson.exports = packageJson.exports || {};

const exportKey = './src/private/featureflags/*';
const exportTarget = './src/private/featureflags/*.js';

if (packageJson.exports[exportKey] !== exportTarget) {
  packageJson.exports[exportKey] = exportTarget;
  fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);
}
