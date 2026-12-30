import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, rmdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { adminConnection, optional, sdk } from './appwrite-admin.ts';

type FunctionConfig = {
  $id: string; name: string; runtime: 'node-22'; execute: string[]; enabled: boolean;
  logging: boolean; entrypoint: string; commands: string; interval?: number; schedule?: string;
  timeout: number; scopes: ('rows.read' | 'rows.write' | 'users.read' | 'files.read' | 'files.write')[]; path: string;
};
const { functions } = JSON.parse(await readFile(new URL('../appwrite.config.json', import.meta.url), 'utf8')) as { functions: FunctionConfig[] };
const temporary = await mkdtemp(join(tmpdir(), 'towntap-appwrite-'));
const require = createRequire(new URL('../appwrite/functions/marketplace-api/package.json', import.meta.url));
const { InputFile } = require('node-appwrite/file');

try {
  const { client, databaseId } = adminConnection();
  const api = new sdk.Functions(client);
  for (const config of functions) {
    const { $id: functionId, path, ...settings } = config;
    const directory = fileURLToPath(new URL(`../${path}/`, import.meta.url));
    const files = ['package.json', 'package-lock.json', 'domain.mjs', 'avatar.mjs', 'media.mjs', 'tools.mjs', 'workflows.mjs', 'release.mjs', 'payments.mjs', 'reminders.mjs', 'notices.mjs', 'reservations.mjs', 'index.mjs', 'worker.mjs', 'push.mjs'];
    const archive = join(temporary, `${functionId}.tar.gz`);
    const packed = spawnSync('tar', ['-czf', archive, '-C', directory, ...files], { stdio: 'inherit' });
    if (packed.status !== 0) throw new Error(`Could not package ${functionId}.`);

    const scopes = Object.values(sdk.ProjectKeyScopes).filter(scope => (settings.scopes as string[]).includes(scope));
    if (scopes.length !== settings.scopes.length) throw new Error(`Unsupported scopes for ${functionId}.`);
    const desired = { ...settings, scopes, runtime: sdk.Runtime.Node22, execute: settings.execute.map(role => role === 'users' ? sdk.Role.users() : role === 'any' ? sdk.Role.any() : role) };
    const current = await optional(() => api.get({ functionId }));
    if (current) await api.update({ functionId, ...desired });
    else await api.create({ functionId, ...desired });
    {
      const existing = await api.listVariables({ functionId });
      const variable = existing.variables.find(item => item.key === 'TOWNTAP_DATABASE_ID');
      const data = { functionId, key: 'TOWNTAP_DATABASE_ID', value: databaseId, secret: false };
      if (variable && variable.value !== databaseId) await api.updateVariable({ ...data, variableId: variable.$id });
      else if (!variable) await api.createVariable({ ...data, variableId: sdk.ID.unique() });
    }
    if(functionId==='marketplace-api'&&process.env.TOWNTAP_MEDIA_ORIGIN){
      const value=process.env.TOWNTAP_MEDIA_ORIGIN;
      if (!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.appwrite\.run$/.test(value)) throw new Error('Invalid photo function origin.');
      const existing=await api.listVariables({functionId});
      const variable=existing.variables.find(item=>item.key==='TOWNTAP_MEDIA_ORIGIN');
      const data={functionId,key:'TOWNTAP_MEDIA_ORIGIN',value,secret:false};
      if(!variable)await api.createVariable({...data,variableId:sdk.ID.unique()});
      else if(variable.value!==value) await api.updateVariable({...data,variableId:variable.$id});
    }
    const deployment = await api.createDeployment({
      functionId, code: InputFile.fromPath(archive, `${functionId}.tar.gz`), activate: true,
      commands: config.commands, entrypoint: config.entrypoint,
    });
    console.log(`${functionId}: deployment queued.`);
    const deadline = Date.now() + 300000;
    while (Date.now() < deadline) {
      const active = await api.getDeployment({ functionId, deploymentId: deployment.$id });
      if (active.status === 'ready') {
        console.log(`${functionId}: ready.`);
        break;
      }
      if (['failed', 'canceled'].includes(active.status)) throw new Error(`${functionId} build ${active.status}. View the deployment log in Appwrite.`);
      await wait(2500);
    }
    const ready = await api.getDeployment({ functionId, deploymentId: deployment.$id });
    const deployed = await api.get({ functionId });
    if (deployed.deploymentId !== deployment.$id) throw new Error(functionId + ': deployment is not active');
    console.log(functionId + ': active deployment ' + deployment.$id);
    if (ready.status !== 'ready') throw new Error(`${functionId} did not become ready within the build window.`);
  }
} finally {
  for (const config of functions) await rm(join(temporary, `${config.$id}.tar.gz`), { force: true });
  await rmdir(temporary);
}
