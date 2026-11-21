const { composePlugins, withNx } = require('@nx/webpack');
const path = require('path');

const GENERATED_CLIENT = path.resolve(__dirname, '../../libs/db/src/generated-client');
const OUTPUT_DIR = path.resolve(__dirname, '../../dist/apps/api');

module.exports = composePlugins(withNx(), (config) => {
  config.context = __dirname;

  config.resolve = config.resolve || {};
  config.resolve.alias = {
    ...config.resolve.alias,
    '@growthplug-care/shared-types': path.resolve(__dirname, '../../libs/shared-types/src/index.ts'),
    '@growthplug-care/shared-utils': path.resolve(__dirname, '../../libs/shared-utils/src/index.ts'),
    '@growthplug-care/db': path.resolve(__dirname, '../../libs/db/src/index.ts'),
  };

  // Keep Prisma's pre-bundled code external. Re-bundling breaks Prisma 6 error
  // classes that extend native Error ("Must call super constructor…").
  config.externals = [
    ...(Array.isArray(config.externals) ? config.externals : config.externals ? [config.externals] : []),
    ({ context, request }, callback) => {
      if (request === '@prisma/client' || request?.startsWith('@prisma/client/')) {
        return callback(null, `commonjs ${request}`);
      }
      // The schema generates its client into libs/db, not @prisma/client, so the
      // rule above never matched it. main.js runs from the repo checkout, where
      // the build's prisma generate leaves this folder.
      if (request && context && path.resolve(context, request) === GENERATED_CLIENT) {
        return callback(null, `commonjs ${path.relative(OUTPUT_DIR, GENERATED_CLIENT)}`);
      }
      // sanitize-html's htmlparser2 needs its own nested entities@7; bundled, it
      // would resolve the hoisted entities@4 from dist/ and crash at startup.
      if (request === 'sanitize-html') {
        return callback(null, `commonjs ${request}`);
      }
      callback();
    },
  ];

  return config;
});
