// ================================================================
//  B-CHAT GLOBAL — Centralized Configuration
//  Edit this file ONCE. All other files import it via:
//    <script src="config.js"></script>
// ================================================================

const CONFIG = {

  // ── SUPABASE ─────────────────────────────────────────────────
  // Get these from: https://supabase.com/dashboard → Project Settings → API
  SUPABASE_URL:      'https://YOUR_PROJECT_ID.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR_SUPABASE_ANON_KEY_HERE',

  // ── AI ENGINE ─────────────────────────────────────────────────
  // After deploying the Edge Function from schema.sql:
  //   supabase functions deploy bchat
  //   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
  AI_ENDPOINT: 'https://YOUR_PROJECT_ID.supabase.co/functions/v1/bchat',

  // ── EMAIL NOTIFICATIONS (Resend) ─────────────────────────────
  // Deployed as Edge Function: supabase/functions/send-order-email
  EMAIL_ENDPOINT:    'https://YOUR_PROJECT_ID.supabase.co/functions/v1/send-order-email',
  RESEND_FROM_EMAIL: 'orders@yourdomain.com',

  // ── ADMIN PANEL ───────────────────────────────────────────────
  // Password for admin.html access. Change this immediately!
  ADMIN_PASSWORD: 'bchat_admin_2026',
  ADMIN_EMAIL:    'admin@yourdomain.com',

  // ── APP META ─────────────────────────────────────────────────
  APP_NAME:    'B-Chat Global',
  APP_URL:     'https://yourdomain.com',
  TRIAL_DAYS:  7,
  PLAN_PRICE:  10,  // USD/month
  KEY_PRICE_DISTRIBUTOR: 5,
  KEY_PRICE_MERCHANT:    10,
  KEY_DURATION_DAYS:     30,

  // ── SUPPORTED LANGUAGES ────────────────────────────────────────
  LANGUAGES: ['en', 'ar', 'fr', 'es', 'de', 'sv'],
};

// ── Supabase Client (auto-initialized when supabase-js is loaded) ─
let supabase = null;

function initSupabase() {
  if (typeof window !== 'undefined' && window.supabase && !supabase) {
    supabase = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
  }
  return supabase;
}

// ── Helper: Check if merchant account is active ──────────────────
async function isMerchantActive(profile) {
  if (!profile) return false;
  const now = new Date();

  // Active paid subscription
  if (profile.is_subscribed && profile.sub_end_date) {
    if (new Date(profile.sub_end_date) > now) return true;
  }

  // Active free trial
  if (profile.trial_end_date && new Date(profile.trial_end_date) > now) return true;

  return false;
}

// ── Helper: Days remaining label ─────────────────────────────────
function getDaysRemaining(profile) {
  const now = new Date();
  let target = null;

  if (profile.is_subscribed && profile.sub_end_date) {
    target = new Date(profile.sub_end_date);
  } else if (profile.trial_end_date) {
    target = new Date(profile.trial_end_date);
  }

  if (!target) return 0;
  const diff = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

// ── Helper: Call AI Edge Function ─────────────────────────────────
async function callAI(messages, systemPrompt) {
  const res = await fetch(CONFIG.AI_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, systemPrompt }),
  });
  const data = await res.json();
  if (data.content && data.content[0]) {
    return data.content[0].text || '';
  }
  throw new Error(data.error || 'AI call failed');
}

// ── Helper: Send order notification email ─────────────────────────
async function sendOrderEmail(merchantEmail, order) {
  const html = `
    <h2>🛍️ New Order on B-Chat Global</h2>
    <table style="border-collapse:collapse;width:100%">
      <tr><td><b>Customer</b></td><td>${order.customer_name}</td></tr>
      <tr><td><b>Phone</b></td><td>${order.customer_phone}</td></tr>
      <tr><td><b>Address</b></td><td>${order.customer_address}</td></tr>
      <tr><td><b>Total</b></td><td>$${order.total}</td></tr>
      <tr><td><b>Products</b></td><td>${JSON.stringify(order.products)}</td></tr>
      <tr><td><b>Language</b></td><td>${order.language.toUpperCase()}</td></tr>
    </table>
    <p style="color:#666;font-size:12px">Powered by B-Chat Global</p>
  `;
  await fetch(CONFIG.EMAIL_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: merchantEmail,
      subject: `New Order — ${order.customer_name}`,
      html,
    }),
  });
}
