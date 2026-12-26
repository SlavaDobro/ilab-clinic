// Taken from the brobobber project (svelt-brobobber/wordpress/tools). Translates the bundled server build of the Svelte site (plain JavaScript, one file) to PHP, so
// WordPress renders exactly the same HTML as the static site. Only the JavaScript that the site's
// templates use is supported; anything else (DOM code in event handlers, which never runs on the
// server) becomes a call that throws, and is listed in `warnings`.
// acorn comes from the Astro site's dependencies (wordpress/ has no node_modules of its own).
import { createRequire } from 'node:module'
const { parse } = createRequire(new URL('../../astro/package.json', import.meta.url))('acorn')

const RESERVED = new Set(['this'])
const GLOBALS = new Set(['Math', 'Object', 'Array', 'String', 'Number', 'Boolean', 'JSON', 'Date', 'Set', 'encodeURIComponent', 'console', 'parseInt', 'parseFloat', 'isNaN', 'Symbol', 'undefined', 'NaN', 'Infinity'])

export function translate(code) {
  const ast = parse(code, { ecmaVersion: 'latest', sourceType: 'module' })
  const warnings = new Set()
  const used = new Map()
  let temp = 0

  /* ---------- names ---------- */
  const phpName = name => {
    let n = name.replace(/\$/g, '_').replace(/[^\w]/g, '_')
    if (RESERVED.has(n) || /^\d/.test(n)) n = '_' + n
    const count = used.get(n) ?? 0
    used.set(n, count + 1)
    return count ? `${n}__${count}` : n
  }

  class Scope {
    constructor(parent, fn) { this.parent = parent; this.fn = fn; this.vars = new Map() }
    declare(name) { if (!this.vars.has(name)) this.vars.set(name, phpName(name)); return this.vars.get(name) }
  }
  let scope = null
  /** @type {{ parent: any, captures: Set<string> }} */
  let fn = null

  const resolve = name => {
    for (let s = scope; s; s = s.parent) {
      if (!s.vars.has(name)) continue
      const v = s.vars.get(name)
      for (let f = fn; f && f !== s.fn; f = f.parent) f.captures.add(v)
      return v
    }
    return null
  }

  const patternNames = (p, out = []) => {
    if (!p) return out
    if (p.type === 'Identifier') out.push(p.name)
    else if (p.type === 'ObjectPattern') for (const q of p.properties) patternNames(q.type === 'RestElement' ? q.argument : q.value, out)
    else if (p.type === 'ArrayPattern') for (const q of p.elements) patternNames(q, out)
    else if (p.type === 'AssignmentPattern') patternNames(p.left, out)
    else if (p.type === 'RestElement') patternNames(p.argument, out)
    return out
  }

  /* ---------- dead code: handlers the server never calls ---------- */
  const references = node => {
    const out = new Map()
    const visit = (n, key, parent) => {
      if (!n || typeof n !== 'object') return
      if (Array.isArray(n)) { for (const x of n) visit(x, key, parent); return }
      if (typeof n.type !== 'string') return
      if (n.type === 'Identifier') {
        if (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) return
        if (parent?.type === 'Property' && key === 'key' && !parent.computed && !parent.shorthand) return
        out.set(n.name, (out.get(n.name) ?? 0) + 1)
        return
      }
      for (const k of Object.keys(n)) if (k !== 'type' && k !== 'start' && k !== 'end') visit(n[k], k, n)
    }
    visit(node)
    return out
  }
  const isPure = init => init && ['ArrowFunctionExpression', 'FunctionExpression'].includes(init.type) ||
    (init?.type === 'CallExpression' && init.callee.type === 'MemberExpression' && init.callee.object.name === '$' && init.callee.property.name === 'derived')
  const prune = body => {
    for (let changed = true; changed;) {
      changed = false
      const total = references(body)
      for (let i = body.length - 1; i >= 0; i--) {
        const st = body[i]
        let name = null
        if (st.type === 'FunctionDeclaration') name = st.id.name
        else if (st.type === 'VariableDeclaration' && st.declarations.length === 1 && st.declarations[0].id.type === 'Identifier' && isPure(st.declarations[0].init)) name = st.declarations[0].id.name
        if (!name) continue
        const own = references(st).get(name) ?? 0
        if ((total.get(name) ?? 0) === own) { body.splice(i, 1); changed = true }
      }
    }
    return body
  }

  /* ---------- expressions ---------- */
  const str = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"
  const unsupported = (node, why) => { warnings.add(why ?? node.type); return `BB_JS::unsupported(${str(why ?? node.type)})` }
  const isString = n => n.type === 'TemplateLiteral' || (n.type === 'Literal' && typeof n.value === 'string') ||
    (n.type === 'BinaryExpression' && n.operator === '+' && (isString(n.left) || isString(n.right))) ||
    (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === '$' && ['escape', 'attr', 'attr_class', 'attr_style', 'stringify', 'attributes'].includes(n.callee.property.name))
  const toStr = n => isString(n) ? expr(n) : `BB_JS::str(${expr(n)})`
  const isBool = n => (n.type === 'BinaryExpression' && ['===', '!==', '==', '!=', '<', '>', '<=', '>=', 'in'].includes(n.operator)) ||
    (n.type === 'UnaryExpression' && n.operator === '!') || (n.type === 'Literal' && typeof n.value === 'boolean') ||
    (n.type === 'LogicalExpression' && n.operator !== '??' && isBool(n.left) && isBool(n.right))
  const cond = n => {
    if (n.type === 'LogicalExpression' && n.operator !== '??') return `(${cond(n.left)} ${n.operator} ${cond(n.right)})`
    if (n.type === 'UnaryExpression' && n.operator === '!') return `!${cond(n.argument)}`
    return isBool(n) ? `(${expr(n)})` : `BB_JS::t(${expr(n)})`
  }
  const isNullish = n => (n.type === 'Literal' && n.value === null) || (n.type === 'Identifier' && n.name === 'undefined') || (n.type === 'UnaryExpression' && n.operator === 'void')
  const keyOf = n => n.computed ? expr(n.property) : str(n.property.name)

  const args = list => list.map(a => a.type === 'SpreadElement' ? `...BB_JS::iter(${expr(a.argument)})` : expr(a)).join(', ')
  const arrayItems = list => {
    if (!list.some(e => e?.type === 'SpreadElement')) return `[${list.map(e => e ? expr(e) : 'null').join(', ')}]`
    const parts = []
    for (const e of list) {
      if (e?.type === 'SpreadElement') parts.push(`BB_JS::iter(${expr(e.argument)})`)
      else parts.push(`[${e ? expr(e) : 'null'}]`)
    }
    return `array_merge(${parts.join(', ')})`
  }

  function expr(n) {
    switch (n.type) {
      case 'Literal':
        if (n.regex) return `new BB_JSRegex(${str(n.regex.pattern)}, ${str(n.regex.flags)})`
        if (n.value === null) return 'null'
        if (typeof n.value === 'string') return str(n.value)
        if (typeof n.value === 'boolean') return n.value ? 'true' : 'false'
        return String(n.value)
      case 'TemplateLiteral': {
        const parts = []
        n.quasis.forEach((q, i) => {
          if (q.value.cooked) parts.push(str(q.value.cooked))
          if (n.expressions[i]) parts.push(toStr(n.expressions[i]))
        })
        if (!parts.length) return "''"
        return parts.length === 1 ? parts[0] : `(${parts.join(' . ')})`
      }
      case 'Identifier': {
        if (n.name === 'undefined') return 'null'
        const v = resolve(n.name)
        if (v) return '$' + v
        if (n.name === 'NaN') return 'NAN'
        if (n.name === 'Infinity') return 'INF'
        if (GLOBALS.has(n.name)) return `BB_JS::fn(${str(n.name)})`
        return unsupported(n, `global ${n.name}`)
      }
      case 'ArrayExpression': return arrayItems(n.elements)
      case 'ObjectExpression': return object(n)
      case 'ArrowFunctionExpression': case 'FunctionExpression': return func(n)
      case 'UnaryExpression':
        if (n.operator === '!') return `!${cond(n.argument)}`
        if (n.operator === '-') return `(-BB_JS::num(${expr(n.argument)}))`
        if (n.operator === '+') return `BB_JS::num(${expr(n.argument)})`
        if (n.operator === 'void') return 'null'
        if (n.operator === 'typeof') return `BB_JS::type(${n.argument.type === 'Identifier' && !resolve(n.argument.name) && !GLOBALS.has(n.argument.name) ? 'null' : expr(n.argument)})`
        return unsupported(n, `unary ${n.operator}`)
      case 'BinaryExpression': return binary(n)
      case 'LogicalExpression': {
        if (n.operator === '??') return `(${expr(n.left)} ?? ${expr(n.right)})`
        if (isBool(n)) return cond(n)
        const t = `$_t${++temp}`
        const left = `BB_JS::t(${t} = ${expr(n.left)})`
        return n.operator === '&&' ? `(${left} ? ${expr(n.right)} : ${t})` : `(${left} ? ${t} : ${expr(n.right)})`
      }
      case 'ConditionalExpression': return `(${cond(n.test)} ? ${expr(n.consequent)} : ${expr(n.alternate)})`
      case 'MemberExpression':
        if (n.object.type === 'Identifier' && n.object.name === 'Math' && !resolve('Math')) return n.property.name === 'PI' ? 'M_PI' : unsupported(n, `Math.${n.property.name}`)
        return `BB_JS::get(${expr(n.object)}, ${keyOf(n)})`
      case 'ChainExpression': return expr(n.expression)
      case 'CallExpression': return call(n)
      case 'NewExpression':
        if (n.callee.name === 'Set') return `BB_JS::set(${args(n.arguments)})`
        if (n.callee.name === 'Map' && !resolve('Map')) return `new BB_JSMap(${args(n.arguments)})`
        if (n.callee.name === 'Date') return `new BB_JSDate(${args(n.arguments)})`
        if (n.callee.name === 'RegExp' && !resolve('RegExp')) return `new BB_JSRegex(BB_JS::str(${expr(n.arguments[0])}), ${n.arguments[1] ? expr(n.arguments[1]) : "''"})`
        return unsupported(n, `new ${n.callee.name ?? '?'}`)
      case 'AssignmentExpression': {
        if (n.left.type !== 'Identifier' && n.left.type !== 'MemberExpression') return unsupported(n, 'assignment pattern')
        const target = lvalue(n.left)
        if (n.operator === '=') return `(${target} = ${expr(n.right)})`
        if (n.operator === '+=') return `(${target} = BB_JS::add(${expr(n.left)}, ${expr(n.right)}))`
        if (n.operator === '??=') return `(${target} ??= ${expr(n.right)})`
        if (['-=', '*='].includes(n.operator)) return `(${target} ${n.operator} ${expr(n.right)})`
        return unsupported(n, `assign ${n.operator}`)
      }
      case 'UpdateExpression': {
        const target = lvalue(n.argument)
        return n.prefix ? `${n.operator}${target}` : `${target}${n.operator}`
      }
      case 'SequenceExpression': return `BB_JS::last(${n.expressions.map(expr).join(', ')})`
      case 'ParenthesizedExpression': return `(${expr(n.expression)})`
      default: return unsupported(n)
    }
  }

  function lvalue(n) {
    if (n.type === 'Identifier') {
      const v = resolve(n.name)
      return v ? '$' + v : '$' + phpName(n.name)
    }
    if (n.type === 'MemberExpression') return `${lvalue(n.object)}[${keyOf(n)}]`
    warnings.add(`lvalue ${n.type}`)
    return '$_discard'
  }

  function binary(n) {
    const { operator: op, left, right } = n
    if (op === '+') {
      if (isString(left) || isString(right)) return `(${toStr(left)} . ${toStr(right)})`
      return `BB_JS::add(${expr(left)}, ${expr(right)})`
    }
    if (op === '===' || op === '==' || op === '!==' || op === '!=') {
      const not = op[0] === '!'
      if (isNullish(right)) return `(${expr(left)} ${not ? '!==' : '==='} null)`
      if (isNullish(left)) return `(${expr(right)} ${not ? '!==' : '==='} null)`
      return `${not ? '!' : ''}BB_JS::eq(${expr(left)}, ${expr(right)})`
    }
    if (['<', '>', '<=', '>='].includes(op)) return `(${expr(left)} ${op} ${expr(right)})`
    if (op === '%') return `BB_JS::mod(${expr(left)}, ${expr(right)})`
    if (op === '/') return `BB_JS::div(${expr(left)}, ${expr(right)})`
    if (op === '-' || op === '*') return `(BB_JS::num(${expr(left)}) ${op} BB_JS::num(${expr(right)}))`
    if (op === 'in') return `BB_JS::has(${expr(right)}, ${expr(left)})`
    if (['&', '|', '^', '<<', '>>'].includes(op)) return `BB_JS::int32(BB_JS::int32(${expr(left)}) ${op} BB_JS::int32(${expr(right)}))`
    if (op === '>>>') return `BB_JS::ushr(${expr(left)}, ${expr(right)})`
    return unsupported(n, `binary ${op}`)
  }

  function object(n) {
    const groups = []
    let current = []
    const flush = () => { if (current.length) groups.push(`[${current.join(', ')}]`); current = [] }
    for (const p of n.properties) {
      if (p.type === 'SpreadElement') { flush(); groups.push(`BB_JS::spread(${expr(p.argument)})`); continue }
      const key = p.computed ? expr(p.key) : p.key.type === 'Identifier' ? str(p.key.name) : str(String(p.key.value))
      if (p.kind === 'set') continue
      if (p.kind === 'get') { current.push(`${key} => (${func(p.value)})()`); continue }
      current.push(`${key} => ${expr(p.value)}`)
    }
    flush()
    if (!groups.length) return '[]'
    return groups.length === 1 ? groups[0] : `array_replace(${groups.join(', ')})`
  }

  function call(n) {
    const c = n.callee.type === 'ChainExpression' ? n.callee.expression : n.callee
    if (c.type === 'MemberExpression') {
      const o = c.object
      const m = c.computed ? null : c.property.name
      if (o.type === 'Identifier' && !c.computed) {
        if (o.name === '$' && resolve('$') === null) return `BB_S::${m}(${args(n.arguments)})`
        if (o.name.startsWith('$$renderer')) return `${expr(o)}->${m}(${args(n.arguments)})`
        if (['Math', 'Object', 'Array', 'JSON', 'Number', 'String'].includes(o.name) && resolve(o.name) === null) return `BB_JS::${o.name.toLowerCase()}_${m}(${args(n.arguments)})`
      }
      if (m === 'push' && (o.type === 'Identifier' || o.type === 'MemberExpression')) return `BB_JS::push(${lvalue(o)}, ${args(n.arguments)})`
      return `BB_JS::call(${expr(o)}, ${keyOf(c)}, [${args(n.arguments)}])`
    }
    if (c.type === 'Identifier') {
      const v = resolve(c.name)
      if (v) return n.optional ? `BB_JS::opt($${v}, [${args(n.arguments)}])` : `$${v}(${args(n.arguments)})`
      if (GLOBALS.has(c.name)) return `BB_JS::g_${c.name.toLowerCase()}(${args(n.arguments)})`
      return unsupported(n, `call ${c.name}`)
    }
    return `(${expr(c)})(${args(n.arguments)})`
  }

  /* ---------- functions ---------- */
  function func(n) {
    if (n.async || n.generator) return `static function () { return ${unsupported(n, 'async function')}; }`
    const outerScope = scope, outerFn = fn
    fn = { parent: outerFn, captures: new Set() }
    scope = new Scope(outerScope, fn)
    const params = []
    const prologue = []
    for (const p of n.params) {
      let target = p, fallback = null
      if (p.type === 'RestElement') { params.push(`...$${scope.declare(p.argument.name)}`); continue }
      if (p.type === 'AssignmentPattern') { target = p.left; fallback = p.right }
      if (target.type === 'Identifier') {
        const v = scope.declare(target.name)
        params.push(`$${v} = null`)
        if (fallback) prologue.push(() => `$${v} = $${v} ?? ${expr(fallback)};`)
      } else {
        const t = `_p${++temp}`
        params.push(`$${t} = null`)
        for (const name of patternNames(target)) scope.declare(name)
        if (fallback) prologue.push(() => `$${t} = $${t} ?? ${expr(fallback)};`)
        prologue.push(() => destructure(target, `$${t}`).join('\n'))
      }
    }
    let body
    if (n.body.type === 'BlockStatement') {
      prune(n.body.body)
      hoist(n.body.body, scope)
      const head = prologue.map(p => p())
      body = [...head, ...statements(n.body.body)].join('\n')
    } else {
      const head = prologue.map(p => p())
      body = [...head, `return ${expr(n.body)};`].join('\n')
    }
    const captures = [...fn.captures]
    fn = outerFn
    scope = outerScope
    const use = captures.length ? ` use (${captures.map(c => '&$' + c).join(', ')})` : ''
    return `function (${params.join(', ')})${use} {\n${body}\n}`
  }

  /* ---------- statements ---------- */
  function hoist(body, target) {
    for (const st of body) {
      const d = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st
      if (d.type === 'VariableDeclaration') for (const decl of d.declarations) for (const name of patternNames(decl.id)) target.declare(name)
      else if (d.type === 'FunctionDeclaration') target.declare(d.id.name)
    }
  }

  function statements(body) {
    const functions = body.filter(s => s.type === 'FunctionDeclaration')
    const others = body.filter(s => s.type !== 'FunctionDeclaration')
    return [...functions.map(statement), ...others.map(statement)]
  }

  function block(n) {
    const body = n.type === 'BlockStatement' ? n.body : [n]
    const outer = scope
    scope = new Scope(outer, fn)
    prune(body)
    hoist(body, scope)
    const out = statements(body).join('\n')
    scope = outer
    return `{\n${out}\n}`
  }

  function destructure(pattern, source) {
    const out = []
    const assign = (target, value) => {
      let fallback = null
      if (target.type === 'AssignmentPattern') { fallback = target.right; target = target.left }
      const v = fallback ? `${value} ?? ${expr(fallback)}` : value
      if (target.type === 'Identifier') out.push(`$${resolve(target.name)} = ${v};`)
      else if (target.type === 'MemberExpression') out.push(`${lvalue(target)} = ${v};`)
      else {
        const t = `$_d${++temp}`
        out.push(`${t} = ${v};`, ...destructure(target, t))
      }
    }
    if (pattern.type === 'Identifier') { out.push(`$${resolve(pattern.name)} = ${source};`); return out }
    if (pattern.type === 'ArrayPattern') {
      pattern.elements.forEach((e, i) => {
        if (!e) return
        if (e.type === 'RestElement') assign(e.argument, `array_slice(BB_JS::iter(${source}), ${i})`)
        else assign(e, `BB_JS::get(${source}, ${i})`)
      })
    } else if (pattern.type === 'ObjectPattern') {
      const taken = []
      for (const p of pattern.properties) {
        if (p.type === 'RestElement') { assign(p.argument, `BB_JS::omit(${source}, [${taken.join(', ')}])`); continue }
        const key = p.computed ? expr(p.key) : p.key.type === 'Identifier' ? str(p.key.name) : str(String(p.key.value))
        taken.push(key)
        assign(p.value, `BB_JS::get(${source}, ${key})`)
      }
    }
    return out
  }

  function declaration(d) {
    const out = []
    for (const decl of d.declarations) {
      if (decl.id.type === 'Identifier') out.push(`$${resolve(decl.id.name)} = ${decl.init ? expr(decl.init) : 'null'};`)
      else {
        const t = `$_d${++temp}`
        out.push(`${t} = ${expr(decl.init)};`, ...destructure(decl.id, t))
      }
    }
    return out.join('\n')
  }

  function statement(n) {
    switch (n.type) {
      case 'VariableDeclaration': return declaration(n)
      case 'FunctionDeclaration': return `$${resolve(n.id.name)} = ${func(n)};`
      case 'ExpressionStatement': return n.directive ? '' : `${expr(n.expression)};`
      case 'ReturnStatement': return `return ${n.argument ? expr(n.argument) : 'null'};`
      case 'BlockStatement': return block(n)
      case 'EmptyStatement': return ''
      case 'BreakStatement': return n.label ? `${unsupported(n, 'labelled break')};` : 'break;'
      case 'ContinueStatement': return n.label ? `${unsupported(n, 'labelled continue')};` : 'continue;'
      case 'IfStatement': return `if (${cond(n.test)}) ${block(n.consequent)}${n.alternate ? ` else ${n.alternate.type === 'IfStatement' ? statement(n.alternate) : block(n.alternate)}` : ''}`
      case 'ForStatement': {
        const outer = scope
        scope = new Scope(outer, fn)
        if (n.init?.type === 'VariableDeclaration') hoist([n.init], scope)
        const init = n.init ? (n.init.type === 'VariableDeclaration' ? declaration(n.init).replace(/;$/, '').split(';\n').join(', ') : expr(n.init)) : ''
        const out = `for (${init}; ${n.test ? cond(n.test) : ''}; ${n.update ? expr(n.update) : ''}) ${block(n.body)}`
        scope = outer
        return out
      }
      case 'ForOfStatement': case 'ForInStatement': {
        const source = n.type === 'ForOfStatement' ? `BB_JS::iter(${expr(n.right)})` : `array_keys((array) ${expr(n.right)})`
        const outer = scope
        scope = new Scope(outer, fn)
        const t = `$_i${++temp}`
        let head
        if (n.left.type === 'VariableDeclaration') {
          hoist([n.left], scope)
          head = destructure(n.left.declarations[0].id, t).join('\n')
        } else head = `${lvalue(n.left)} = ${t};`
        const body = block(n.body)
        scope = outer
        return `foreach (${source} as ${t}) {\n${head}\n${body.slice(2)}`
      }
      case 'WhileStatement': return `while (${cond(n.test)}) ${block(n.body)}`
      case 'ThrowStatement': return `${unsupported(n, 'throw')};`
      case 'TryStatement': return `${unsupported(n, 'try')};`
      default: return `${unsupported(n)};`
    }
  }

  /* ---------- program ---------- */
  fn = { parent: null, captures: new Set() }
  scope = new Scope(null, fn)
  const exports = []
  const body = []
  const imports = []
  for (const st of ast.body) {
    if (st.type === 'ImportDeclaration') {
      for (const s of st.specifiers) {
        if (s.type === 'ImportNamespaceSpecifier' && s.local.name === '$') continue
        imports.push([s.local.name, s.imported?.name ?? 'default', st.source.value])
        scope.declare(s.local.name)
      }
    } else if (st.type === 'ExportNamedDeclaration') {
      if (st.declaration) body.push(st.declaration)
      for (const s of st.specifiers) exports.push([s.exported.name ?? s.exported.value, s.local.name])
    } else body.push(st)
  }
  hoist(body, scope)
  const head = imports.map(([local, name, source]) => `$${resolve(local)} = BB_S::import(${str(source)}, ${str(name)});`)
  const main = statements(body)
  const tail = `return [${exports.map(([name, local]) => `${str(name)} => $${resolve(local)}`).join(', ')}];`
  return { php: [...head, ...main, tail].join('\n'), warnings: [...warnings], imports }
}
