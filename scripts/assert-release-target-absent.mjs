export async function assertReleaseTargetAbsent({
  tag,
  apiUrl,
  repository,
  token,
  fetcher = fetch,
}) {
  if (!/^v\d+\.\d+\.\d+(?:-rc\.\d+)?$/.test(tag ?? '')) throw new Error('Invalid release tag.');
  if (!apiUrl || !repository || !token) throw new Error('Release-target verification is not configured.');

  const base = `${apiUrl.replace(/\/$/, '')}/repos/${repository}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
  };
  for (const [path, resource] of [
    [`/git/ref/tags/${tag}`, 'Tag'],
    [`/releases/tags/${tag}`, 'Release'],
  ]) {
    const response = await fetcher(`${base}${path}`, { method: 'GET', headers });
    if (response.status === 404) continue;
    if (response.status === 200) throw new Error(`${resource} already exists; refusing to alter it.`);
    throw new Error(`Could not verify whether the ${resource.toLowerCase()} exists (HTTP ${response.status}); refusing.`);
  }
}
