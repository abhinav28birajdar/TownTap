import {appendFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {stagingProject} from './staging-project.mjs';

const config=JSON.parse(readFileSync(new URL('../app.json',import.meta.url))).expo;
const profiles=JSON.parse(readFileSync(new URL('../eas.json',import.meta.url))).build;

export function updateTarget(env){
  if(env.GITHUB_REF!=='refs/heads/master'||!['preview','staging'].includes(env.CHANNEL)||
    !env.NOTE?.trim()||profiles[env.CHANNEL].channel!==env.CHANNEL||
    !config.runtimeVersion||env.TOWNTAP_RUNTIME!==config.runtimeVersion||
    config.updates.url!=='https://u.expo.dev/'+config.extra.eas.projectId)throw Error('Unapproved reference, channel, runtime or update project.');
  const {EXPO_PUBLIC_APPWRITE_ENDPOINT:endpoint,EXPO_PUBLIC_APPWRITE_PROJECT_ID:project}=profiles.preview.env;
  if(project!==env.TOWNTAP_TEST_PRODUCTION_ID)throw Error('Permanent project mismatch.');
  const target=env.CHANNEL==='staging'?stagingProject(env):{endpoint,project};
  if(/[\r\n]/.test(target.endpoint+target.project))throw Error('Invalid update target.');
  return {EXPO_PUBLIC_APPWRITE_ENDPOINT:target.endpoint,EXPO_PUBLIC_APPWRITE_PROJECT_ID:target.project};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const target=updateTarget(process.env);
  for(const [k,v] of Object.entries(target))appendFileSync(process.env.GITHUB_ENV,k+'='+v+'\n');
}
