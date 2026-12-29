export type Path = 'Customer' | 'Business';
export function workspaceFor(prefs: unknown) {
  // This selects the starting screen only. Every store and role still comes from Appwrite.
  return (prefs as {townTapStart?:unknown} | null)?.townTapStart === 'Business' ? 'Business' : 'Home';
}

export function passwordScore(value: string) {
  if (!value) return 0;
  if (value.length < 8) return 1;
  return 2 + Number(value.length >= 12) + Number(/[a-z]/i.test(value) && /\d/.test(value) && /[^a-z0-9]/i.test(value));
}
