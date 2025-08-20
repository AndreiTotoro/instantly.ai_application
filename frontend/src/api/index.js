export const API_BASE = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

export async function listEmails() {
  const res = await fetch(`${API_BASE}/emails`);
  if (!res.ok) throw new Error('Failed to fetch emails');
  return res.json();
}

export async function createEmail(payload) {
  const res = await fetch(`${API_BASE}/emails`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create email');
  return res.json();
}

