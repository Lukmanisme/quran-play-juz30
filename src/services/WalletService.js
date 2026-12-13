/**
 * Integrasi perolehan koin Qur'an Play ke dompet PS4 Timer (khusus profil "Zaidan").
 * Endpoint ./api/wallet dan ./api/wallet/earn diproksi ke sambung-ayat (:8120)
 * yang terhubung langsung ke Saldo Belajar Anak pada PS4 Controller (:8090).
 */

export function isZaidanProfile(profile) {
  return String(profile?.name || '').trim().toLowerCase() === 'zaidan';
}

export async function fetchPs4Wallet() {
  try {
    const res = await fetch('./api/wallet', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data?.balance_points !== 'number') return null;
    return data;
  } catch {
    return null;
  }
}

export async function earnPs4Coins({
  playerName,
  amount,
  source = 'quranplay',
  detail = "Qur'an Play",
  claimKey = null,
}) {
  const cleanName = String(playerName || '').trim();
  if (cleanName.toLowerCase() !== 'zaidan') return null;
  const pts = Math.max(0, Math.round(Number(amount) || 0));
  if (pts <= 0) return null;

  try {
    const res = await fetch('./api/wallet/earn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        player_name: cleanName,
        amount: pts,
        source,
        detail,
        claim_key: claimKey || null,
      }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
