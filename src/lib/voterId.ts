// Shared anonymous listener identity. The level system tracks progress per
// listener without requiring an account.
export function getOrCreateVoterId(): string {
  const KEY = '8pm_voter_id';
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = 'voter_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(KEY, id);
  }
  return id;
}
