import { SAFE_PACKAGE_ID, SOURCES } from './catalog.js';

export const WINGET_FLAGS = [
  '--exact',
  '--silent',
  '--accept-package-agreements',
  '--accept-source-agreements',
  '--disable-interactivity'
];

export function assertInstallableApp(app) {
  if (!app || typeof app.id !== 'string' || !SAFE_PACKAGE_ID.test(app.id)) {
    throw new TypeError(`Invalid package ID: ${app && app.id}`);
  }
  if (!SOURCES.has(app.source)) {
    throw new TypeError(`Invalid package source for ${app.id}`);
  }
}

export function buildInstallCommand(app) {
  assertInstallableApp(app);
  return `winget install --id "${app.id}" --source ${app.source} ${WINGET_FLAGS.join(' ')}`;
}

export function buildCommandText(apps) {
  return apps.map(buildInstallCommand).join('\n');
}
