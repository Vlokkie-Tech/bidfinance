/* Bidfinance — Supabase client. Loaded after the Supabase CDN script on any
   page that needs auth or the applications table. The anon key is meant to
   be public; every real permission boundary is enforced by RLS. */
const SUPABASE_URL = 'https://acyqkfqxyfdqjnapeusz.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFjeXFrZnF4eWZkcWpuYXBldXN6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY4OTY5NzMsImV4cCI6MjEwMjQ3Mjk3M30.JylJGEC5vmakYOJrcjkIig5jKAG5dVWzFeRsiwqAZuo';

window.sb = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);

/* Ensures a session exists (creating an anonymous one if not) and returns
   the user id. Every screen from Sign Up onward calls this before reading
   or writing the applications row. */
async function ensureSession() {
  const { data: { session } } = await window.sb.auth.getSession();
  if (session) return session.user.id;

  const { data, error } = await window.sb.auth.signInAnonymously();
  if (error) throw error;
  return data.user.id;
}

/* Returns this user's current in-progress (draft) application row, or null. */
async function getDraftApplication() {
  const { data, error } = await window.sb
    .from('applications')
    .select('*')
    .eq('status', 'draft')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/* Returns this user's most recent application regardless of status — used
   by Track Application, since by the time someone is tracking, the row is
   no longer a draft. */
async function getLatestApplication() {
  await ensureSession();
  const { data, error } = await window.sb
    .from('applications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/* Used after a returning user logs in: reuses their existing draft
   application if they have one, otherwise creates a fresh one under their
   now-authenticated account. Either way, they land on Financing Selector
   next — logging in never skips financing/amount/ID/bank steps, it just
   attaches whichever application they continue to a real account. */
async function getOrCreateDraftApplication() {
  const { data: { user } } = await window.sb.auth.getUser();
  const existing = await getDraftApplication();
  if (existing) return existing;

  const { data, error } = await window.sb
    .from('applications')
    .insert({ user_id: user.id, email: user.email, status: 'draft' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/* Resolves the current draft application's id — from the local Bidfinance
   state cache if present, otherwise recovered from Supabase (handles a
   fresh tab / reopened browser where sessionStorage was cleared but the
   Supabase auth session persisted). */
async function getApplicationId() {
  const cached = Bidfinance.getState().applicationId;
  if (cached) return cached;

  await ensureSession();
  const draft = await getDraftApplication();
  if (!draft) throw new Error('No application in progress — please start from Sign Up.');
  Bidfinance.setState({ applicationId: draft.id });
  return draft.id;
}

/* Updates the current draft application row with the given fields. This is
   what every step-screen calls on Continue/Submit so the record is written
   live, not just held in sessionStorage. */
async function updateApplication(patch) {
  const id = await getApplicationId();
  const { data, error } = await window.sb
    .from('applications')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

/* Uploads an ID or selfie capture to the private "verification" bucket at
   "<user_id>/<kind>.<ext>" and saves that path on the application row
   (id_document_url for kind 'id', selfie_url for kind 'selfie'). The bucket
   is private, so this stores a path, not a public URL — viewing it later
   means generating a short-lived signed URL from that path. */
async function uploadVerificationDocument(kind, file) {
  const userId = await ensureSession();
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const path = `${userId}/${kind}.${ext}`;

  const { error: uploadError } = await window.sb.storage
    .from('verification')
    .upload(path, file, { upsert: true, contentType: file.type || 'image/jpeg' });
  if (uploadError) throw uploadError;

  const column = kind === 'id' ? 'id_document_url' : 'selfie_url';
  await updateApplication({ [column]: path });
  return path;
}

/* Fires the post-signing application summary email via the send-summary-email
   Edge Function. Non-critical to the signing flow — failures are logged, not
   thrown, so a flaky email never blocks someone from reaching Confirmed. */
async function sendSummaryEmail(payload) {
  try {
    const { data: { session } } = await window.sb.auth.getSession();
    const token = session?.access_token || SUPABASE_ANON_KEY;
    const res = await fetch(`${SUPABASE_URL}/functions/v1/send-summary-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `HTTP ${res.status}`);
    }
  } catch (err) {
    console.error('Could not send summary email:', err);
  }
}
