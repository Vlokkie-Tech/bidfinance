// Bidfinance — sends the signed application summary to the applicant's
// own email via Resend. Fired once, right after Confirm & Sign finalizes.
//
// Deploy: supabase functions deploy send-summary-email
// Secret required (Project Settings → Edge Functions → Secrets, or
// `supabase secrets set RESEND_API_KEY=re_xxx`): RESEND_API_KEY

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const FROM_ADDRESS = 'Bidfinance <onboarding@resend.dev>';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function formatMoney(n: number | null | undefined) {
  if (n == null) return '—';
  return 'R' + Number(n).toLocaleString('en-ZA', { maximumFractionDigits: 0 });
}

function row(label: string, value: string, last = false) {
  const border = last ? '' : 'border-bottom:1px solid rgba(255,255,255,0.1);';
  return `<tr><td style="padding:10px 0;color:#8D9CB4;${border}">${label}</td><td style="padding:10px 0;text-align:right;${border}">${value}</td></tr>`;
}

function buildHtml(app: Record<string, unknown>) {
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;background:#0b1b33;padding:32px 16px;">
    <div style="max-width:480px;margin:0 auto;background:#0f2140;border-radius:16px;padding:32px;color:#F3F6FB;">
      <div style="font-weight:700;font-size:20px;letter-spacing:-0.02em;margin-bottom:24px;">bidfinance</div>
      <h1 style="font-size:22px;margin:0 0 8px;">You're all set${app.name ? `, ${app.name}` : ''}</h1>
      <p style="font-size:14px;color:#B9C4D6;margin:0 0 28px;">Reference ${app.reference || '—'}. Here's a summary of your signed application.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        ${row('Bank', String(app.bank ?? '—'))}
        ${row('Interest rate', `${app.rate ?? '—'}%`)}
        ${row('Loan amount', formatMoney(app.amount as number))}
        ${row('Term', `${app.term ?? '—'} years`)}
        ${row('Est. monthly payment', formatMoney(app.monthly as number))}
        <tr><td style="padding:10px 0;color:#F3F6FB;font-weight:700;">Total repayable</td><td style="padding:10px 0;text-align:right;font-weight:700;color:#D9A54A;">${formatMoney(app.totalRepayable as number)}</td></tr>
      </table>
      <p style="font-size:12px;color:#8D9CB4;margin-top:28px;line-height:1.5;">This is a summary of the offer you signed via Bidfinance. Your application is now with ${app.bank ?? 'the bank'} for final review — you can track its status any time from your Bidfinance account.</p>
    </div>
  </div>`;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    if (!RESEND_API_KEY) throw new Error('RESEND_API_KEY is not configured');

    const app = await req.json();
    if (!app.email) throw new Error('Missing recipient email');

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: [app.email],
        subject: `Your Bidfinance application summary — ${app.reference || ''}`,
        html: buildHtml(app),
      }),
    });

    const result = await resendRes.json();
    if (!resendRes.ok) throw new Error(result.message || 'Resend API error');

    return new Response(JSON.stringify({ ok: true, id: result.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: (err as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
