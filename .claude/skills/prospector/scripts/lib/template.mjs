// The page template engine. Frozen interface: directions and newsite.mjs both depend on it.
//
//   {{path}}                         value, HTML-escaped (safe in text and in quoted attributes)
//   {{{path}}}                       raw value, for fragments the pipeline built itself (logo_html, vd_data ...)
//   <!--if:EXPR-->A<!--else-->B<!--/if-->     else is optional; blocks nest
//   <!--each:PATH as NAME-->...<!--/each-->   inside: {{NAME.x}} {{index}} {{index0}} {{index2}} {{first}} {{last}} {{count}}
//
// EXPR is one or more terms joined by && or || (evaluated left to right, no brackets):
//   path        truthy: non-empty string/array/object, true, any number except 0
//   !path       not truthy
//   path == "text"   path != "text"   (also bare words and numbers on the right)
//
// Paths are dot paths into the context ("copy.headline", "photos.0.src", "item.name").
// A path that does not exist renders as nothing and is reported in `missing`.

const TAG = /<!--\s*(if:|else|\/if|each:|\/each)\s*([^>]*?)\s*-->/g;

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ESC[c]);

function lookup(path, scopes, missing) {
  const parts = String(path).trim().split('.');
  for (let s = scopes.length - 1; s >= 0; s--) {
    let cur = scopes[s];
    let ok = true;
    for (const p of parts) {
      if (cur !== null && cur !== undefined && typeof cur === 'object' && p in cur) cur = cur[p];
      else {
        ok = false;
        break;
      }
    }
    if (ok) return cur;
  }
  if (missing) missing.add(String(path).trim());
  return undefined;
}

function truthy(v) {
  if (Array.isArray(v)) return v.length > 0;
  if (v && typeof v === 'object') return Object.keys(v).length > 0;
  if (typeof v === 'string') return v.trim().length > 0;
  return Boolean(v);
}

function literal(text) {
  const t = text.trim();
  const q = t.match(/^(["'])(.*)\1$/);
  return q ? q[2] : t;
}

function evalTerm(term, scopes) {
  const cmp = term.match(/^(.+?)\s*(==|!=)\s*(.+)$/);
  if (cmp) {
    const left = lookup(cmp[1], scopes);
    const same = String(left ?? '') === literal(cmp[3]);
    return cmp[2] === '==' ? same : !same;
  }
  const t = term.trim();
  if (t.startsWith('!')) return !truthy(lookup(t.slice(1), scopes));
  return truthy(lookup(t, scopes));
}

function evalExpr(expr, scopes) {
  // Left to right: "a && b || c" is ((a && b) || c).
  const tokens = expr.split(/\s*(&&|\|\|)\s*/);
  let value = evalTerm(tokens[0], scopes);
  for (let i = 1; i < tokens.length; i += 2) {
    const rhs = evalTerm(tokens[i + 1], scopes);
    value = tokens[i] === '&&' ? value && rhs : value || rhs;
  }
  return value;
}

function parse(tpl) {
  const root = { type: 'root', children: [] };
  const stack = [root];
  let last = 0;
  const push = (node) => {
    const top = stack[stack.length - 1];
    (top.type === 'if' && top.inElse ? top.otherwise : top.children).push(node);
  };
  for (const m of tpl.matchAll(TAG)) {
    if (m.index > last) push({ type: 'text', value: tpl.slice(last, m.index) });
    last = m.index + m[0].length;
    const [, kind, arg] = m;
    const top = stack[stack.length - 1];
    if (kind === 'if:') {
      const node = { type: 'if', expr: arg, children: [], otherwise: [], inElse: false };
      push(node);
      stack.push(node);
    } else if (kind === 'else') {
      if (top.type !== 'if' || top.inElse) throw new Error(`template: stray <!--else--> near "${tpl.slice(Math.max(0, m.index - 40), m.index)}"`);
      top.inElse = true;
    } else if (kind === '/if') {
      if (top.type !== 'if') throw new Error(`template: <!--/if--> without <!--if:--> near "${tpl.slice(Math.max(0, m.index - 40), m.index)}"`);
      stack.pop();
    } else if (kind === 'each:') {
      const parts = arg.match(/^(\S+)\s+as\s+([A-Za-z_]\w*)$/);
      if (!parts) throw new Error(`template: bad each "${arg}" (use <!--each:list as item-->)`);
      const node = { type: 'each', path: parts[1], name: parts[2], children: [] };
      push(node);
      stack.push(node);
    } else if (kind === '/each') {
      if (top.type !== 'each') throw new Error(`template: <!--/each--> without <!--each:--> near "${tpl.slice(Math.max(0, m.index - 40), m.index)}"`);
      stack.pop();
    }
  }
  if (last < tpl.length) push({ type: 'text', value: tpl.slice(last) });
  if (stack.length > 1) {
    const open = stack[stack.length - 1];
    throw new Error(`template: unclosed <!--${open.type}:${open.expr || open.path}-->`);
  }
  return root;
}

function fill(text, scopes, missing) {
  return text
    .replace(/\{\{\{\s*([^{}]+?)\s*\}\}\}/g, (_, p) => {
      const v = lookup(p, scopes, missing);
      return v === undefined || v === null ? '' : String(v);
    })
    .replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, p) => {
      const v = lookup(p, scopes, missing);
      return v === undefined || v === null ? '' : escapeHtml(v);
    });
}

function walk(nodes, scopes, missing) {
  let out = '';
  for (const n of nodes) {
    if (n.type === 'text') out += fill(n.value, scopes, missing);
    else if (n.type === 'if') out += walk(evalExpr(n.expr, scopes) ? n.children : n.otherwise, scopes, missing);
    else if (n.type === 'each') {
      const list = lookup(n.path, scopes, missing);
      const items = Array.isArray(list) ? list : [];
      items.forEach((item, i) => {
        const scope = {
          [n.name]: item,
          index: i + 1,
          index0: i,
          index2: String(i + 1).padStart(2, '0'),
          first: i === 0,
          last: i === items.length - 1,
          count: items.length,
        };
        out += walk(n.children, [...scopes, scope], missing);
      });
    }
  }
  return out;
}

/** Render a template. Returns { html, missing } where missing lists paths that did not resolve. */
export function renderWithReport(tpl, context) {
  const missing = new Set();
  const html = walk(parse(tpl).children, [context], missing);
  return { html, missing: [...missing].sort() };
}

/** Render a template to a string. With { strict: true }, an unresolved {{path}} throws. */
export function render(tpl, context, { strict = false } = {}) {
  const { html, missing } = renderWithReport(tpl, context);
  if (strict && missing.length) throw new Error(`template: unresolved paths: ${missing.join(', ')}`);
  return html;
}
