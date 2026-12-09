import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';

export default {
  env: {
    apiEndpoint: process.env.API_ENDPOINT || 'http://127.0.0.1:8000/',
  },
  e2e: {
    baseUrl: 'http://127.0.0.1:4200',
    // The hook builds a single support entry point for GeoNature and Individuals.
    supportFile: false,
    fixturesFolder: false,
    specPattern: 'cypress/e2e/**/*.spec.js',
    setupNodeEvents(_on: unknown, config: { projectRoot: string; supportFile: string | false }) {
      const geonatureFrontend = path.resolve(
        process.env.GEONATURE_FRONTEND || path.join(config.projectRoot, '../../GeoNature/frontend')
      );
      const geonatureSupport = path.join(geonatureFrontend, 'cypress/support/e2e.js');
      if (!existsSync(geonatureSupport)) {
        throw new Error('Set GEONATURE_FRONTEND to the path of GeoNature/frontend.');
      }

      const moduleSupport = path.join(config.projectRoot, 'cypress/support');
      const supportDirectory = mkdtempSync(path.join(tmpdir(), 'individuals-cypress-'));
      process.once('exit', () => rmSync(supportDirectory, { recursive: true, force: true }));

      const supportFile = path.join(supportDirectory, 'e2e.js');
      const imports = [
        geonatureSupport,
        path.join(moduleSupport, 'commands.js'),
        path.join(moduleSupport, 'intercept-global-config.js'),
      ].map((file) => `import ${JSON.stringify(file.split(path.sep).join('/'))};`);
      writeFileSync(supportFile, `${imports.join('\n')}\n`);
      config.supportFile = supportFile;

      return config;
    },
  },
};
