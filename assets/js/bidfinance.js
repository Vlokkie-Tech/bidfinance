/* Bidfinance — shared runtime: state, finance math, progress steps, reveal
   animation. Every screen loads this file; page-specific logic stays in a
   small inline script at the bottom of each screen. */
const Bidfinance = (() => {
  const STORAGE_KEY = 'bidfinanceState';

  const RATES = {
    house: { 'Standard Bank': 11.2, 'Nedbank': 11.9, 'Capitec': 12.6 },
    vehicle: { 'Standard Bank': 12.9, 'Nedbank': 13.25, 'Capitec': 12.95 },
  };
  const TERMS = { house: 240, vehicle: 72 };
  const TERM_YEARS = { house: 20, vehicle: 6 };
  const DEFAULTS = { subject: 'house', amount: 1500000, term: 20 };
  const SLIDER = { min: 50000, max: 5000000, step: 10000 };

  // Screens in flow order, each mapped to its progress-bar percentage.
  // Recomputed from the actual screen order (the numbers baked into the
  // original export did not match this order and went backwards in places).
  // Banks Bidding / Offers come before Confirm & Sign — you can't review
  // and sign a specific bank's offer before banks have bid and you've
  // picked one.
  const STEPS = [
    'estimate', 'signup', 'financing-selector', 'amount-selector',
    'id-scan', 'selfie-scan', 'bank-details', 'confirm-details',
    'banks-bidding', 'offers', 'confirm-sign', 'application-confirmed',
  ];

  function progressFor(stepId) {
    const i = STEPS.indexOf(stepId);
    if (i === -1) return null;
    return Math.round(((i + 1) / STEPS.length) * 100);
  }

  function initProgress(stepId) {
    const pct = progressFor(stepId);
    if (pct === null) return;
    const fill = document.querySelector('.progress-fill');
    if (fill) fill.style.setProperty('--progress', pct + '%');
  }

  function getState() {
    try {
      return Object.assign({}, DEFAULTS, JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}'));
    } catch (e) {
      return Object.assign({}, DEFAULTS);
    }
  }

  function setState(patch) {
    const next = Object.assign({}, getState(), patch);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  function monthlyPayment(principal, annualRatePct, months) {
    const r = annualRatePct / 100 / 12;
    return principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
  }

  function formatMoney(n) {
    return 'R' + Math.round(n).toLocaleString('en-ZA').replace(/,/g, ' ');
  }

  function computeOffers(subject, amount) {
    const months = TERMS[subject];
    const rates = RATES[subject];
    return Object.keys(rates)
      .map((name) => ({ name, rate: rates[name], monthly: monthlyPayment(amount, rates[name], months) }))
      .sort((a, b) => a.monthly - b.monthly)
      .map((o, i) => Object.assign({}, o, { isBest: i === 0 }));
  }

  function observeReveal(root) {
    const els = (root || document).querySelectorAll('.reveal:not([data-reveal-bound])');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => { el.classList.add('visible'); el.setAttribute('data-reveal-bound', ''); });
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    els.forEach((el) => { el.setAttribute('data-reveal-bound', ''); io.observe(el); });
  }

  document.addEventListener('DOMContentLoaded', () => observeReveal());

  return {
    RATES, TERMS, TERM_YEARS, DEFAULTS, SLIDER, STEPS,
    progressFor, initProgress, getState, setState,
    monthlyPayment, formatMoney, computeOffers, observeReveal,
  };
})();
