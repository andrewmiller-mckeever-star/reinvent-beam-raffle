(() => {
  const OPTIONS = {
    role: {
      q: 'Your role', type: 'radio', required: true, other: 'Your role',
      options: ['Software engineer', 'AI/ML engineer', 'Engineering leader', 'Founder / executive', 'Product', 'Data / analytics', 'Other'],
    },
    models: {
      q: 'Which models do you use today?', hint: 'Pick any', type: 'checkbox', other: 'Which other models?',
      options: ['Claude (Anthropic)', 'GPT (OpenAI)', 'Gemini (Google)', 'Grok (xAI)', 'Llama / Muse (Meta)', 'Qwen', 'DeepSeek', 'Kimi', 'GLM', 'MiniMax', 'Mistral', 'gpt-oss', 'Beam', 'Other'],
    },
    providers: {
      q: 'Where do you run inference?', hint: 'Pick any', type: 'checkbox', other: 'Which other providers?',
      options: ['OpenAI API', 'Anthropic API', 'Google Vertex / Gemini API', 'AWS Bedrock', 'Azure', 'OpenRouter or another router', 'Together, Fireworks, Baseten, or similar', 'Self-hosted (vLLM, SGLang)', 'Other'],
    },
    harnesses: {
      q: 'Which harness or agent tools does your team use?', hint: 'Pick any', type: 'checkbox', other: 'Which other tools?',
      options: ['Claude Code', 'Codex', 'Cursor', 'GitHub Copilot', 'Factory Droid', 'Windsurf', 'Cline / Roo / OpenCode', 'Agent framework (LangGraph, CrewAI, Agents SDK)', 'Custom in-house', 'None yet', 'Other'],
    },
    cloud: {
      q: 'Primary cloud', type: 'radio', other: 'Which cloud?',
      options: ['AWS', 'Google Cloud', 'Azure', 'Multi-cloud', 'On-prem', 'Other'],
    },
    workflows: {
      q: 'Which workflows use the most tokens?', hint: 'Pick any', type: 'checkbox', other: 'Which other workflows?',
      options: ['Coding agents', 'RAG / internal search', 'Web research agents', 'Customer support / chat', 'Document and data extraction', 'Background automation agents', 'Evals, synthetic data, or RL', 'Content generation', 'Other'],
    },
    monthly_spend: {
      q: 'Monthly inference spend', type: 'radio',
      options: ['Under $1K', '$1K–10K', '$10K–50K', '$50K–250K', '$250K–1M', '$1M+', "I don't know"],
    },
    monthly_tokens: {
      q: 'Monthly token volume', hint: 'Best guess is fine', type: 'radio',
      options: ['Under 100M', '100M–1B', '1B–10B', '10B–100B', '100B+', "I don't know"],
    },
    priorities: {
      q: 'What matters most when you pick a provider?', hint: 'Pick any', type: 'checkbox',
      options: ['Lower cost', 'Lower latency', 'Higher rate limits', 'Model quality', 'Zero data retention', 'US hosting / compliance', 'Uptime and failover', 'Open-weight models'],
    },
    web_data: {
      q: 'Do your agents use live web data?', type: 'radio',
      options: ['Yes, today', 'Not yet, but we need it', 'No', 'Not sure'],
    },
    web_capabilities: {
      q: 'Which web data would help your agents?', hint: 'Pick any', type: 'checkbox', other: 'What else?',
      options: ['Web search', 'Page fetching and extraction', 'News', 'People search', 'Company data', 'Knowledge and entity facts', 'Deep research', 'Financial data', 'Other'],
    },
    evaluating: {
      q: 'Are you evaluating new inference providers or models?', type: 'radio',
      options: ['Now', 'Within 3 months', 'In 6+ months', 'Not looking'],
    },
    follow_up: {
      q: 'Want a short call about Beam on the Inference Router?', type: 'radio',
      options: ['Yes', 'No'],
    },
  };

  const cfg = window.RAFFLE_CONFIG || {};
  const params = new URLSearchParams(location.search);
  const booth = params.has('booth');
  const source = booth ? 'kiosk' : (params.get('src') || 'direct').slice(0, 40);
  const QUEUE_KEY = 'beamRaffleQueue';

  const form = document.getElementById('raffle');
  const thanks = document.getElementById('thanks');
  const formError = form.querySelector('.form-error');
  const submitBtn = form.querySelector('.submit');

  if (booth) document.body.classList.add('booth');

  // ---------- Render option groups ----------
  let uid = 0;
  for (const [key, def] of Object.entries(OPTIONS)) {
    const host = form.querySelector(`[data-group="${key}"]`);
    if (!host) continue;
    host.className = 'group';
    host.dataset.key = key;
    const q = document.createElement('p');
    q.className = 'q';
    q.id = `q-${key}`;
    q.textContent = def.q;
    if (def.hint) {
      const hint = document.createElement('span');
      hint.className = 'hint';
      hint.textContent = def.hint;
      q.append(hint);
    }
    const chips = document.createElement('div');
    chips.className = 'chips';
    chips.setAttribute('role', def.type === 'radio' ? 'radiogroup' : 'group');
    chips.setAttribute('aria-labelledby', q.id);
    for (const opt of def.options) {
      const label = document.createElement('label');
      label.className = 'chip';
      const input = document.createElement('input');
      input.type = def.type;
      input.name = key;
      input.value = opt;
      input.id = `opt-${++uid}`;
      const span = document.createElement('span');
      span.textContent = opt;
      label.append(input, span);
      chips.append(label);
    }
    host.append(q, chips);
    if (def.required) {
      const err = document.createElement('span');
      err.className = 'field-error';
      err.textContent = 'Please pick one.';
      host.append(err);
    }
    if (def.other) {
      const other = document.createElement('input');
      other.className = 'other-input';
      other.name = `${key}_other`;
      other.placeholder = def.other;
      other.maxLength = 300;
      other.hidden = true;
      other.setAttribute('aria-label', def.other);
      host.append(other);
    }
    host.addEventListener('change', () => syncGroup(host, def));
  }

  function syncGroup(host, def) {
    const inputs = [...host.querySelectorAll('.chips input')];
    const checked = inputs.filter((i) => i.checked);
    const other = host.querySelector('.other-input');
    if (other) {
      const show = checked.some((i) => i.value === 'Other');
      other.hidden = !show;
      if (!show) other.value = '';
    }
    host.classList.remove('invalid');
  }

  // ---------- Validation ----------
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function validate() {
    const bad = [];
    const mark = (el, isBad) => { el.classList.toggle('invalid', isBad); if (isBad) bad.push(el); };
    const val = (n) => form.elements[n].value.trim();
    mark(form.querySelector('[data-field="name"]'), !val('name'));
    mark(form.querySelector('[data-field="email"]'), !EMAIL_RE.test(val('email')));
    mark(form.querySelector('[data-field="company"]'), !val('company'));
    mark(form.querySelector('[data-group="role"]'), !form.querySelector('input[name="role"]:checked'));
    mark(form.querySelector('[data-field="rules_agreed"]'), !form.elements.rules_agreed.checked);
    return bad;
  }

  form.addEventListener('input', (e) => {
    const holder = e.target.closest('.invalid');
    if (holder) holder.classList.remove('invalid');
  });

  // ---------- Collect ----------
  function collect() {
    const fd = new FormData(form);
    const entry = {};
    const keys = new Set([...fd.keys()]);
    for (const k of keys) {
      const vals = fd.getAll(k).map((v) => String(v).trim()).filter(Boolean);
      entry[k] = vals.join('; ');
    }
    entry.email = (entry.email || '').toLowerCase();
    entry.rules_agreed = entry.rules_agreed ? 'Yes' : 'No';
    entry.contact_ok = entry.contact_ok ? 'Yes' : 'No';
    entry.source = source;
    entry.user_agent = navigator.userAgent.slice(0, 300);
    entry.client_id = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now() + Math.random());
    return entry;
  }

  // ---------- Send with an offline queue (conference Wi-Fi is unreliable) ----------
  const loadQueue = () => { try { return JSON.parse(localStorage.getItem(QUEUE_KEY)) || []; } catch { return []; } };
  const saveQueue = (q) => { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch { /* storage full or blocked */ } };

  async function post(entry) {
    if (!cfg.endpoint) throw new Error('Entry endpoint is not configured yet.');
    // no-cors: Apps Script does not send CORS headers on POST, so the response is opaque.
    // fetch only rejects on a network failure, which is the case the queue is for.
    await fetch(cfg.endpoint, { method: 'POST', mode: 'no-cors', body: new URLSearchParams(entry) });
  }

  let flushing = false;
  async function flushQueue() {
    if (flushing) return true;
    flushing = true;
    try {
      let q = loadQueue();
      while (q.length) {
        const head = q[0];
        await post(head);
        q = loadQueue().filter((e) => e.client_id !== head.client_id);
        saveQueue(q);
      }
      return true;
    } catch {
      return false;
    } finally {
      flushing = false;
    }
  }

  window.addEventListener('online', () => { flushQueue().then((ok) => { if (ok) thanks.querySelector('.queued').hidden = true; }); });
  flushQueue();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;
    const bad = validate();
    if (bad.length) {
      bad[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      const focusable = bad[0].querySelector('input');
      if (focusable) setTimeout(() => focusable.focus({ preventScroll: true }), 350);
      return;
    }
    const entry = collect();
    if (entry.website) { showThanks(entry, false); return; }

    if (!cfg.endpoint) {
      formError.textContent = 'Entries open shortly. Please try again in a few minutes.';
      formError.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';
    saveQueue([...loadQueue(), entry]);
    const sent = await flushQueue();
    showThanks(entry, !sent);
  });

  function showThanks(entry, queued) {
    const first = (entry.name || '').split(/\s+/)[0];
    document.getElementById('thanks-name').textContent = first ? `, ${first}` : '';
    thanks.querySelector('.queued').hidden = !queued;
    form.hidden = true;
    thanks.hidden = false;
    thanks.scrollIntoView({ behavior: 'smooth', block: 'center' });
    thanks.focus({ preventScroll: true });
    if (booth) setTimeout(resetForNext, 10000);
  }

  // ---------- Kiosk: reset for the next person ----------
  function resetForNext() {
    form.reset();
    form.querySelectorAll('.group').forEach((g) => syncGroup(g, OPTIONS[g.dataset.key]));
    form.querySelectorAll('.invalid').forEach((el) => el.classList.remove('invalid'));
    submitBtn.disabled = false;
    submitBtn.textContent = 'Enter the raffle';
    thanks.hidden = true;
    form.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (booth) {
    let idle;
    const bump = () => { clearTimeout(idle); idle = setTimeout(resetForNext, 120000); };
    ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((ev) => window.addEventListener(ev, bump, { passive: true }));
    bump();
  }
})();
