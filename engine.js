/* Voltslip engine - faithful browser port of the tested Python engine
   (app/money.py, app/importers.py, app/rules.py from the Oct 13 build, 27/27 tests).
   Deterministic: integer cents only, no floats, no network. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Voltslip = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function MoneyError(msg) { this.name = 'MoneyError'; this.message = msg; }
  function parseMoney(value) {
    let s = String(value == null ? '' : value).trim();
    if (s === '') throw new MoneyError('empty amount');
    let neg = false;
    if (s.startsWith('-')) { neg = true; s = s.slice(1).trim(); }
    s = s.replace(/\$/g, '').replace(/,/g, '').trim();
    if (!/^\d+(\.\d+)?$/.test(s)) throw new MoneyError('not a number: ' + JSON.stringify(String(value)));
    const dot = s.indexOf('.');
    if (dot >= 0 && s.length - dot - 1 > 2) throw new MoneyError('more than 2 decimal places: ' + JSON.stringify(String(value)));
    const cents = Math.round(parseFloat(s) * 100);
    return neg ? -cents : cents;
  }
  function fmtMoney(cents, currency) {
    const sign = cents < 0 ? '-' : '';
    return sign + (currency || 'USD') + ' ' + (Math.abs(cents) / 100).toFixed(2);
  }
  /* RFC4180 CSV reader -> array of row objects keyed by header */
  function parseCsv(text) {
    const rows = []; let field = '', row = [], inQ = false;
    const pushF = () => { row.push(field); field = ''; };
    const pushR = () => { pushF(); rows.push(row); row = []; };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ',') pushF();
      else if (ch === '\n') pushR();
      else if (ch === '\r') { /* skip */ }
      else field += ch;
    }
    if (field !== '' || row.length) pushR();
    if (!rows.length) throw new Error('empty file');
    const headers = rows[0].map(h => (h || '').trim());
    const out = [];
    for (let r = 1; r < rows.length; r++) {
      if (rows[r].length === 1 && rows[r][0] === '') continue;
      const o = {};
      headers.forEach((h, j) => { o[h] = rows[r][j] !== undefined ? rows[r][j] : ''; });
      out.push(o);
    }
    return { headers, rows: out };
  }
  function need(headers, required) {
    const missing = required.filter(c => headers.indexOf(c) < 0);
    if (missing.length) throw new Error('missing required columns: ' + missing.join(', '));
  }
  function parseDt(value, field, rowno) {
    const s = String(value == null ? '' : value).trim();
    if (!s) throw new Error('row ' + rowno + ': ' + field + ' is required');
    const d = new Date(s.replace(' ', 'T'));
    if (isNaN(d.getTime())) throw new Error('row ' + rowno + ': ' + field + ' is not an ISO datetime: ' + JSON.stringify(s));
    return d;
  }
  /* importers: return {rows, errors} mirroring the Python validation */
  function importRefunds(text, tenantCurrency) {
    const { headers, rows } = parseCsv(text);
    need(headers, ['refund_ref', 'order_id', 'amount', 'occurred_at']);
    const out = [], errors = [];
    rows.forEach((r, k) => {
      const i = k + 2;
      try {
        const ref = (r.refund_ref || '').trim(), oid = (r.order_id || '').trim();
        if (!ref) throw new Error('row ' + i + ': refund_ref is required');
        if (!oid) throw new Error('row ' + i + ': order_id is required');
        let amount;
        try { amount = parseMoney(r.amount); } catch (e) { throw new Error('row ' + i + ': ' + e.message); }
        if (amount <= 0) throw new Error('row ' + i + ': amount must be positive');
        const cur = (r.currency || '').trim().toUpperCase();
        if (cur && cur !== tenantCurrency) throw new Error('row ' + i + ': currency ' + cur + ' does not match tenant currency ' + tenantCurrency);
        const total = (r.order_total || '').trim();
        let totalCents = null;
        if (total) {
          try { totalCents = parseMoney(total); } catch (e) { throw new Error('row ' + i + ': ' + e.message); }
          if (totalCents <= 0) throw new Error('row ' + i + ': order_total must be positive');
        }
        const occurred = parseDt(r.occurred_at, 'occurred_at', i);
        out.push({ refund_ref: ref, order_id: oid, amount_cents: amount, currency: cur || tenantCurrency,
          order_total_cents: totalCents, issued_by: (r.issued_by || '').trim(), occurred_at: occurred.toISOString(), _dt: occurred });
      } catch (e) { errors.push(e.message); }
    });
    return { rows: out, errors };
  }
  function importApprovals(text) {
    const { headers, rows } = parseCsv(text);
    need(headers, ['order_id', 'approved_limit', 'approved_by', 'approved_at']);
    const out = [], errors = [];
    rows.forEach((r, k) => {
      const i = k + 2;
      try {
        const oid = (r.order_id || '').trim();
        if (!oid) throw new Error('row ' + i + ': order_id is required');
        let limit;
        try { limit = parseMoney(r.approved_limit); } catch (e) { throw new Error('row ' + i + ': ' + e.message); }
        if (limit <= 0) throw new Error('row ' + i + ': approved_limit must be positive');
        const at = parseDt(r.approved_at, 'approved_at', i);
        out.push({ approval_ref: (r.approval_ref || '').trim(), order_id: oid, approved_limit_cents: limit,
          approved_by: (r.approved_by || '').trim(), approved_at: at.toISOString(), _dt: at });
      } catch (e) { errors.push(e.message); }
    });
    return { rows: out, errors };
  }
  function importConversations(text) {
    const { headers, rows } = parseCsv(text);
    need(headers, ['conversation_ref', 'order_id', 'channel', 'started_at']);
    const out = [], errors = [];
    rows.forEach((r, k) => {
      const i = k + 2;
      try {
        const ref = (r.conversation_ref || '').trim();
        if (!ref) throw new Error('row ' + i + ': conversation_ref is required');
        parseDt(r.started_at, 'started_at', i);
        out.push({ conversation_ref: ref, order_id: (r.order_id || '').trim(),
          customer_ref: (r.customer_ref || '').trim(), channel: (r.channel || '').trim() });
      } catch (e) { errors.push(e.message); }
    });
    return { rows: out, errors };
  }
  const RULE_META = {
    DUPLICATE_REFUND: { label: 'Duplicate refund', severity: 'high' },
    OVER_APPROVED_LIMIT: { label: 'Over approved limit', severity: 'high' },
    MISSING_APPROVAL: { label: 'Missing approval', severity: 'high' },
    OVER_ORDER_TOTAL: { label: 'Refunds exceed order total', severity: 'high' },
    UNMATCHED_CONVERSATION: { label: 'No support conversation on record', severity: 'info' },
  };
  function evaluate(refunds, approvals, convByOrder, settings) {
    const out = [];
    const apprByOrder = {};
    approvals.forEach(a => { (apprByOrder[a.order_id] = apprByOrder[a.order_id] || []).push(a); });
    Object.keys(apprByOrder).forEach(oid => apprByOrder[oid].sort((a, b) => a._dt - b._dt));
    const byOrder = {};
    refunds.forEach(r => { (byOrder[r.order_id] = byOrder[r.order_id] || []).push(r); });
    const threshold = settings.approval_threshold_cents;
    const windowMs = settings.duplicate_window_days * 86400000;
    const mk = (rule, oid, refundRefs, convRefs, apprRefs, amountCents, currency, details) => ({
      rule_code: rule, label: RULE_META[rule].label, severity: RULE_META[rule].severity,
      order_id: oid, refund_refs: refundRefs.slice().sort(), conversation_refs: convRefs.slice().sort(),
      approval_refs: apprRefs.slice().sort(), amount_cents: amountCents, currency, details,
    });
    Object.keys(byOrder).forEach(oid => {
      const rows = byOrder[oid].slice().sort((a, b) => (a._dt - b._dt) || a.refund_ref.localeCompare(b.refund_ref));
      const convs = convByOrder[oid] || [];
      const currency = rows[0].currency;
      // DUPLICATE_REFUND: greedy time clusters within window
      let cluster = [rows[0]]; const clusters = [];
      for (let k = 1; k < rows.length; k++) {
        if (rows[k]._dt - cluster[0]._dt <= windowMs) cluster.push(rows[k]);
        else { clusters.push(cluster); cluster = [rows[k]]; }
      }
      clusters.push(cluster);
      clusters.forEach(cl => {
        if (cl.length >= 2) {
          out.push(mk('DUPLICATE_REFUND', oid, cl.map(r => r.refund_ref), convs, [],
            cl.reduce((s, r) => s + r.amount_cents, 0), currency,
            { refund_count: cl.length, first_at: cl[0].occurred_at, last_at: cl[cl.length - 1].occurred_at,
              window_days: settings.duplicate_window_days }));
        }
      });
      // per-refund approval rules
      const apprs = apprByOrder[oid] || [];
      rows.forEach(r => {
        const prior = apprs.filter(a => a._dt <= r._dt);
        const later = apprs.filter(a => a._dt > r._dt);
        if (prior.length) {
          const latest = prior[prior.length - 1];
          if (r.amount_cents > latest.approved_limit_cents) {
            const aref = latest.approval_ref || ('approval@' + latest.approved_at);
            out.push(mk('OVER_APPROVED_LIMIT', oid, [r.refund_ref], convs, [aref], r.amount_cents, currency,
              { refund_amount_cents: r.amount_cents, approved_limit_cents: latest.approved_limit_cents,
                excess_cents: r.amount_cents - latest.approved_limit_cents,
                approved_by: latest.approved_by, approved_at: latest.approved_at }));
          }
        } else if (r.amount_cents >= threshold) {
          const detail = { refund_amount_cents: r.amount_cents, approval_threshold_cents: threshold, issued_by: r.issued_by };
          const apprRefs = [];
          if (later.length) {
            const nxt = later[0];
            apprRefs.push(nxt.approval_ref || ('approval@' + nxt.approved_at));
            detail.later_approval_at = nxt.approved_at;
            detail.note = 'An approval exists but was recorded after the refund.';
          }
          out.push(mk('MISSING_APPROVAL', oid, [r.refund_ref], convs, apprRefs, r.amount_cents, currency, detail));
        }
      });
      // OVER_ORDER_TOTAL
      const totals = rows.filter(r => r.order_total_cents).map(r => r.order_total_cents);
      if (totals.length) {
        const orderTotal = Math.max.apply(null, totals);
        const refunded = rows.reduce((s, r) => s + r.amount_cents, 0);
        if (refunded > orderTotal) {
          out.push(mk('OVER_ORDER_TOTAL', oid, rows.map(r => r.refund_ref), convs, [], refunded - orderTotal, currency,
            { order_total_cents: orderTotal, refunded_cents: refunded, excess_cents: refunded - orderTotal }));
        }
      }
      // UNMATCHED_CONVERSATION
      if (oid && !convs.length) {
        rows.forEach(r => {
          out.push(mk('UNMATCHED_CONVERSATION', oid, [r.refund_ref], [], [], r.amount_cents, currency,
            { note: 'No support conversation references this order.' }));
        });
      }
    });
    return out;
  }
  return { parseMoney, MoneyError, fmtMoney, parseCsv, importRefunds, importApprovals, importConversations, evaluate, RULE_META };
});
