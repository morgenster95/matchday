// pixkicker.app on Firebase Hosting: adds the custom domain (if missing), prints its state and the DNS records
// the registrar must have, and adds the domain to the Google sign-in authorized domains. Run: Actions -> domain.
import { cert } from 'firebase-admin/app';
const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
const { access_token: tok } = await cert(sa).getAccessToken();
const P = sa.project_id, DOMAINS = ['pixkicker.app', 'www.pixkicker.app'];
const api = async (method, url, body) => {
  const r = await fetch(url, { method, headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) console.log(`! ${method} ${url.split('?')[0].split('/').slice(-2).join('/')}: ${r.status} ${j.error?.message || ''}`);
  return r.ok ? j : null;
};
const H = `https://firebasehosting.googleapis.com/v1beta1/projects/${P}/sites/${P}/customDomains`;
const have = ((await api('GET', H)) || {}).customDomains || [];
for (const d of DOMAINS) {
  if (!have.some((x) => x.name.endsWith(`/${d}`))) {
    const body = d.startsWith('www.') ? { redirectTarget: 'pixkicker.app' } : {};
    console.log(`+ adding ${d}`, (await api('POST', `${H}?customDomainId=${d}`, body)) ? 'ok' : 'failed');
  }
}
await new Promise((r) => setTimeout(r, 5000));
for (const d of DOMAINS) {
  const x = await api('GET', `${H}/${d}`);
  if (!x) continue;
  console.log(`\n${d}: host ${x.hostState}, ownership ${x.ownershipState}, cert ${x.cert?.state || '-'}`);
  for (const u of x.requiredDnsUpdates?.desired || []) for (const rec of u.records || []) console.log(`  DNS want: ${u.domainName} ${rec.type} ${rec.rdata} (${rec.requiredAction || 'ADD'})`);
  for (const u of x.requiredDnsUpdates?.discovered || []) for (const rec of u.records || []) console.log(`  DNS now:  ${u.domainName} ${rec.type} ${rec.rdata}`);
  for (const i of x.issues || []) console.log(`  issue: ${i.message || JSON.stringify(i)}`);
}
// Google sign-in on the new domain
const C = `https://identitytoolkit.googleapis.com/admin/v2/projects/${P}/config`;
const cfg = await api('GET', C);
if (cfg) {
  const ad = cfg.authorizedDomains || [];
  const add = DOMAINS.filter((d) => !ad.includes(d));
  if (add.length) console.log(`\nauth domains + ${add.join(', ')}:`, (await api('PATCH', `${C}?updateMask=authorizedDomains`, { authorizedDomains: [...ad, ...add] })) ? 'ok' : 'failed');
  else console.log('\nauth domains already ok');
}
