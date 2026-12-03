/**
 * Local smoke without MCP transport: config + availability (no book by default).
 * Optional: TISCHBUCH_SMOKE_BOOK=1 creates then cancels a test reservation.
 */
import * as api from './guest-api.js';
import { VENUES } from './supabase.js';

const book = process.env.TISCHBUCH_SMOKE_BOOK === '1';

async function withRetry(label, fn, { tries = 4, baseMs = 800 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const msg = String(e?.message || e);
      const transient = /fetch failed|network|ECONN|ETIMEDOUT|ENOTFOUND|503|502|429/i.test(msg);
      if (!transient || i === tries - 1) throw e;
      const wait = baseMs * 2 ** i;
      console.warn(`retry ${label} (${i + 1}/${tries}) after ${wait}ms: ${msg}`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw last;
}

function isOfflineHost(err) {
  const msg = String(err?.message || err || '');
  const cause = String(err?.cause?.code || err?.cause?.message || '');
  return /ENOTFOUND|EAI_AGAIN|getaddrinfo|NXDOMAIN|fetch failed/i.test(msg + ' ' + cause);
}

try {
  for (const v of VENUES) {
    const cfg = await withRetry(`config:${v.slug}`, () => api.getVenueConfig(v.slug));
    let date = cfg.open_from || new Date().toISOString().slice(0, 10);
    if (cfg.open_from) {
      const d = new Date(cfg.open_from + 'T12:00:00');
      d.setDate(d.getDate() + 1);
      date = d.toISOString().slice(0, 10);
    }
    const prop = await withRetry(`slots:${v.slug}`, () =>
      api.proposeSlots({ slug: v.slug, date, pax: 2, limit: 3 }),
    );
    console.log(
      'OK',
      v.slug,
      cfg.name,
      `open_from=${cfg.open_from || '(sofort)'}`,
      prop.message_de,
      prop.proposals.map((p) => p.time).join(', ') || '(keine)',
    );

    if (book && prop.proposals[0]) {
      const created = await withRetry(`book:${v.slug}`, () =>
        api.createReservation({
          slug: v.slug,
          date,
          start: prop.proposals[0].time,
          pax: 2,
          name: 'MCP Smoke Test',
          phone: '+436601234567',
          email: 'mcp-smoke@example.com',
          note: 'Automatischer Smoke — bitte ignorieren',
          source: 'mcp-smoke',
        }),
      );
      const code = String(created.reservation.code || '');
      console.log('  booked', code);
      if (code) {
        await withRetry(`cancel:${v.slug}`, () =>
          api.cancelReservation({ code, key: 'mcp-smoke@example.com' }),
        );
        console.log('  cancelled', code);
      }
    }
  }
} catch (e) {
  if (isOfflineHost(e)) {
    console.warn(
      'WARN: live Supabase host unreachable (DNS/network). Skipping MCP smoke — SPA demo still works offline with ?demo=1.',
    );
    console.warn(String(e?.message || e));
    process.exit(0);
  }
  throw e;
}

console.log(book ? '\nSmoke with book/cancel done.' : '\nRead-only smoke done. Set TISCHBUCH_SMOKE_BOOK=1 to book+cancel once.');
