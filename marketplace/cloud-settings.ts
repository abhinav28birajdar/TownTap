export function cloudSettings(endpoint: string, project: string) {
  const url = endpoint.trim().replace(/\/$/, '');
  const projectId = project.trim();
  if (!/^https:\/\/(?:[a-z0-9-]+\.)?cloud\.appwrite\.io\/v1$/.test(url)) {
    throw new Error('Use the HTTPS Appwrite Cloud endpoint ending in /v1 from project settings.');
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(projectId)) {
    throw new Error('Enter the public project ID from Appwrite settings.');
  }
  return { endpoint: url, project: projectId };
}
