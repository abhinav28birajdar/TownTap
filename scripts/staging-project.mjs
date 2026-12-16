import { cloudSettings } from '../marketplace/cloud-settings.ts';

export function stagingProject(env = process.env) {
  const settings = cloudSettings(env.TOWNTAP_TEST_ENDPOINT || '', env.TOWNTAP_TEST_PROJECT_ID || '');
  const production = [env.TOWNTAP_TEST_PRODUCTION_ID, env.APPWRITE_PROJECT_ID]
    .map(id => id?.trim().toLowerCase()).filter(Boolean);
  if (!production.length || settings.project.toLowerCase() === '6b1eabf7001cde0a175d' || production.includes(settings.project.toLowerCase())) {
    throw new Error('Configure a separate Appwrite staging project and the production project ID.');
  }
  return settings;
}

export function readSessions(value) {
  try {
    return JSON.parse(value);
  } catch {
    throw new Error('Configure staging sessions as valid JSON in the dedicated environment secret.');
  }
}
