#!/usr/bin/env node
// draftleak: stops draft leftovers from being published.
// One file, no dependencies, no network. MIT.
//   draftleak caption.txt post.md     check files
//   pbpaste | draftleak               check whatever you are about to paste
// Exit code: 0 clean (or only warnings) · 1 something leaked · 2 bad usage

// Words that turn [brackets] into a blank somebody forgot to fill in. Every word inside must be here.
const FIELD = new Set((
  'your my the a of for and or here insert add enter event evento first last full company brand business product service name names ' +
  'surname link url date day time month year city town neighborhood neighbourhood address phone number email price amount title topic location website client ' +
  'customer recipient placeholder handle username hashtag hashtags cta ' +
  'tu tus su mi el la los las de del aquí aqui inserta insertar añade agrega pon nombre apellido empresa marca negocio producto ' +
  'servicio enlace fecha hora ciudad dirección direccion teléfono telefono número numero correo precio título titulo tema lugar web cliente ' +
  'tuo tua il lo di qui inserisci aggiungi nome cognome azienda prodotto servizio data ora città citta indirizzo telefono numero prezzo titolo luogo sito'
).split(' '));

// Openings that give a blank away whatever comes next: [insert your best offer], [nombre del local], [nome del ristorante].
// The second line keeps real editor's notes out: [name withheld], [nombre ficticio].
const BLANK_START = /^(?:(?:insert|enter|your|inserta|insertar|inserte|escribe|pon|tu|tus|inserisci|scrivi|il tuo|la tua|tuo|tua)|(?:name|date|link|price|address|title|number|nombre|fecha|hora|enlace|precio|direcci[oó]n|t[ií]tulo|n[uú]mero|nome|data|ora|prezzo|indirizzo|titolo|numero) (?:of|for|to|here|de|del|al|aqu[ií]|di|dello|della|dell['’]|qui))(?=\s|['’]|$)/iu;
const EDITOR_NOTE = /withheld|redacted|changed|omitted|ficticio|cambiad|omitid|reservad|fittizi|cambiat|omess|di fantasia/iu;

// Labels that only make sense to whoever wrote the draft.
const LABEL = 'caption|hook|gancho|aggancio|copy|prompt|image prompt|cta|voice ?over|vo|alt text|texto alternativo|' +
  'post text|post copy|texto del post|testo del post|pie de foto|internal notes?|notas? internas?|note interne|nota interna|' +
  'note to self|draft|borrador|bozza|first comment|primer comentario|primo commento';
const PICTURE = 'photos?|images?|pictures?|visuals?|cover|thumbnail|fotos?|im[aá]gen(?:es)?|portada|immagin[ei]|copertina';
const NOTHING = 'none|n\\/?a|no|tbd|tbc|pending|placeholder|ningun[ao]?|pendiente|nessuna?|da (?:fare|definire)|por definir';
const DRAFTED = 'caption|post|draft|rewrite|copy|headline|bio|tweet|thread|description|newsletter|blog post|email';
const EDITED = 'revised|rewritten|polished|improved|shorter|longer|punchier|snappier|updated|refined|cleaned[- ]up|edited|alternative';
const PIEZA = 'texto|post|publicaci[oó]n|descripci[oó]n|caption|copy|borrador|versi[oó]n|versiones|propuestas?|correo';
const PEZZO = 'testo|post|didascalia|descrizione|caption|copy|bozza|version[ei]|propost[ae]|email';
const OPENER = '(?:(?:sure|certainly|of course|absolutely|great)[!,.:]?\\s+)?here(?:[\'’]s| is| are)\\s+';
const B = '(?<![\\p{L}\\d])', E = '(?![\\p{L}\\d])'; // word edges that also work with accents

// [kind, regex, options]. warn: shown but does not block. plain: only where Markdown is not rendered.
const RULES = [
  // 1. The chatbot's reply, pasted along with the text
  ['chatbot reply', `^${OPENER}(?:a|an|the|your|my)?\\s*(?:[\\w-]+ ){0,3}?(?:${EDITED}|(?:more|less) \\w+)\\s+(?:[\\w-]+ ){0,3}(?:${DRAFTED}|version|text)s?${E}[^.!?]*:\\s*$`],
  ['chatbot reply', `^${OPENER}(?:a|an|the|your|some|two|three|four|five|\\d+)\\s+(?:[\\w-]+ ){0,3}(?:${DRAFTED})s?${E}[^.!?]*:\\s*$`],
  ['chatbot reply', `${B}(?:as|i['’]?a?m(?: just)?) an? (?:(?:ai|artificial intelligence|large)(?: language)? (?:model|assistant)${E}|ai,)`],
  ['chatbot reply', `^(?:if you(?:['’]d| would)? (?:want|like|prefer),? i can(?: also)? (?:write|make|create|draft|turn|adapt|rewrite|give|generate)|(?:would you like|do you want|let me know if you(?:['’]d| would)? (?:want|like)) me to (?:write|make|create|draft|turn|adapt|adjust|tweak|rewrite|shorten|translate|generate|add|give))${E}.*${B}(?:version|versions|caption|draft|post|headline|tone|shorter|longer|hashtags)${E}`],
  ['chatbot reply', `^(?:¡?claro(?: que s[ií])?[!,.]*\\s+|¡?por supuesto[!,.]*\\s+)?aqu[ií] (?:tienes|te dejo|va|est[aá])\\s+(?:(?:el|la|un|una|tu|dos|tres|cuatro|cinco|\\d+)\\s+)?(?:[\\p{L}]+ ){0,2}?(?:${PIEZA})${E}[^.!?]*:\\s*$`],
  ['chatbot reply', `${B}(?:como modelo de lenguaje|como (?:una )?inteligencia artificial,|come modello linguistico)`],
  ['chatbot reply', `(?:¿(?:quieres|te gustar[ií]a|quiere) que (?:(?:te|le|lo|la|los|las) ){0,2}(?:haga|adapte|escriba|reescriba|prepare|cree|genere|acorte|ajuste|traduzca)|^si quieres,? (?:tambi[eé]n )?puedo (?:hacer|adaptar|escribir|reescribir|preparar|crear|generar|acortar|ajustar)(?:te|lo|la)*)${E}.*${B}(?:versi[oó]n|versiones|texto|post|caption|tono|cort[ao]|hashtags|linkedin|instagram|facebook)${E}`],
  ['chatbot reply', `^(?:certo[!,.]*\\s+|certamente[!,.]*\\s+)?ecco\\s+(?:(?:il|la|un|una|lo|due|tre|quattro|cinque|\\d+)\\s+)?(?:tuo |tua )?(?:[\\p{L}]+ ){0,2}?(?:${PEZZO})${E}[^.!?]*:\\s*$`],
  ['chatbot reply', `^(?:vuoi che (?:(?:te|ti|lo|la) ){0,2}(?:faccia|adatti|scriva|riscriva|prepari|crei|generi|accorci|traduca)|se vuoi,? posso (?:anche )?(?:fare|adattare|scrivere|riscrivere|preparare|creare|generare|accorciare)(?:ti|lo|la)?)${E}.*${B}(?:versione|versioni|testo|post|caption|tono|hashtag|linkedin|instagram|facebook)${E}`],
  ['chatbot reply', `^(?:i hope this helps|espero que te sirva|spero che ti sia utile)${E}`, { warn: true }],

  // 2. Citation codes and tracking left by AI chats
  ['AI residue', 'oaicite|contentReference\\[|oai_citation|attributableIndex|【\\d+[†:][^】]*】|\\bturn\\d+(?:search|view|news|image|file)\\d+\\b'],
  ['AI residue', 'utm_source=(?:chatgpt\\.com|openai|copilot\\.com|perplexity)'],

  // 3. Blanks nobody filled in ([brackets], {braces} and <Angles> are handled in blanks(), below)
  ['empty placeholder', '\\{\\{[\\w ]{1,40}\\}\\}|\\*\\|\\w{1,40}\\|\\*|%[A-Z_]{0,20}NAME%'],
  ['empty placeholder', '\\{\\{[^{}]{1,80}\\}\\}|\\{%[^{}]{1,80}%\\}|\\$\\{\\w{1,40}\\}', { plain: true }],
  ['empty placeholder', `${B}lorem ipsum${E}`],
  ['empty placeholder', '[$€£]\\s?X{2,}\\b|\\bX{4,}\\b|\\b(?:LINK|URL)_HERE\\b', { exact: true }],

  // 4. To-dos. "TODO" is also Spanish for "everything", so it only counts as "TODO:" or "TODO("
  ['to-do', '(?<!\\p{Lu}\\s)\\bTODO(?=:|\\()|\\bFIXME\\b|\\bTKTK\\b', { exact: true }],
  ['to-do', '\\bTB[DC]\\b', { exact: true, warn: true }],

  // 5. Notes to the team
  ['internal note', `^[\\s>*_-]*\\(?\\**(?:${LABEL})(?: option| opci[oó]n)?\\s*(?:\\([^)]{1,20}\\))?\\**\\s*\\d*\\s*:`],
  ['internal note', `^[\\s>*_-]*\\(?\\**(?:${PICTURE})\\s*(?:\\([^)]{1,20}\\))?\\**\\s*:\\**\\s*(?:(?:${NOTHING})\\s*(?:[.,;)]|$)|.*${B}(?:no photos?|sin fotos?|senza foto|graphic design|dise[ñn]o gr[aá]fico|grafica|stock photo|ai[- ]generated)${E})`],

  // 6. Markup that shows up as symbols in a caption, an SMS or an email subject
  ['raw markup', '\\*\\*[^\\s*][^*]*\\*\\*|^#{1,6}\\s+\\S|^\\|.*\\|\\s*$|^```|\\[[^\\][]{1,200}\\]\\(https?:', { plain: true }],
  ['raw markup', '<!--|-->|</?(?:p|br|div|span|strong|b|em|i|ul|li|a|h[1-6])\\b[^<>]{0,300}>', { plain: true }],
].map(([kind, source, o = {}]) => ({ kind, re: new RegExp(source, o.exact ? 'gu' : 'giu'), ...o }));

// [Your Name], {nombre}, <City Name>… but not [1], [sic], a [Markdown link](…) or an HTML <title>
function blanks(line) {
  return [...line.matchAll(/\[([^\][]{2,60})\](?!\(|\[|:)|(?<![{$])\{([^{}]{2,60})\}|<(\p{Lu}[^<>]{1,60})>/gu)].filter((m) => {
    const inside = (m[1] ?? m[2] ?? m[3]).trim();
    if (EDITOR_NOTE.test(inside)) return false;
    if (!m[2] && BLANK_START.test(inside.replace(/[_-]+/g, ' '))) return true;
    const words = inside.toLowerCase().split(/[\s_/'’-]+/).filter(Boolean);
    return words.length > 0 && words.every((w) => FIELD.has(w));
  });
}

/** Returns [{ line, column, kind, text, warn }]. `markdown: true` when the text will be rendered as Markdown. */
export function check(text, { markdown = false, allow = [] } = {}) {
  const found = [];
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  // Front matter (the "title: …" block on top of a Markdown post) is data, not text.
  const front = markdown && lines[0].trim() === '---' && /^[\w-]+:/.test(lines[1] || '') ? lines.indexOf('---', 1) : -1;
  let fence = false;
  lines.forEach((raw, i) => {
    let line = raw;
    if (markdown) {
      if (i <= front) return;
      if (/^\s*(```|~~~)/.test(raw)) { fence = !fence; return; }
      if (fence) return;
      line = raw.replace(/(`+)[^`]*\1/g, (code) => ' '.repeat(code.length)); // inline code is not prose
    }
    const add = (m, kind, warn = false) => {
      if (allow.some((re) => raw.search(re) >= 0)) return;
      if (found.some((f) => f.line === i + 1 && f.kind === kind)) return;
      found.push({ line: i + 1, column: m.index + 1, kind, text: raw.trim(), warn });
    };
    for (const r of RULES) if (!(r.plain && markdown)) for (const m of line.matchAll(r.re)) add(m, r.kind, r.warn);
    for (const m of blanks(line)) add(m, 'empty placeholder');
  });
  return found;
}

const HELP = `draftleak: stops draft leftovers from being published

  draftleak <file> [more files]     .md and .mdx are read as Markdown, the rest as plain text
  <command> | draftleak             reads standard input

  --markdown        treat the text as Markdown
  --allow <regex>   ignore lines that match (can be repeated)
  --json            machine-readable output

Exit code: 0 clean or only warnings, 1 something leaked, 2 bad usage`;

function main(argv, fs) {
  const files = [], allow = [];
  let json = false, markdown = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { console.log(HELP); return 0; }
    else if (a === '--json') json = true;
    else if (a === '--markdown') markdown = true;
    else if (a === '--allow') {
      if (argv[i + 1] === undefined) throw new Error('--allow needs a regex');
      allow.push(new RegExp(argv[++i], 'iu'));
    } else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else files.push(a);
  }
  if (!files.length && process.stdin.isTTY) { console.log(HELP); return 2; }
  const color = process.stdout.isTTY && !process.env.NO_COLOR;
  const paint = (n, s) => (color ? `\x1b[${n}m${s}\x1b[0m` : s);
  const results = (files.length ? files : [0]).flatMap((f) => check(fs.readFileSync(f, 'utf8'),
    { markdown: markdown || /\.mdx?$/i.test(String(f)), allow }).map((x) => ({ file: f || 'stdin', ...x })));
  const leaks = results.filter((x) => !x.warn).length;
  if (json) console.log(JSON.stringify(results, null, 2));
  else {
    for (const x of results) {
      const where = `${x.file}:${x.line}`;
      const short = x.text.length > 90 ? `${x.text.slice(0, 89)}…` : x.text;
      console.log(`${x.warn ? paint(33, '!') : paint(31, '✗')} ${where}  ${paint(1, x.kind)}${x.warn ? ' (warning)' : ''}\n    ${short}`);
    }
    console.log(leaks ? paint(31, `\n${leaks} leak${leaks > 1 ? 's' : ''}. Do not publish yet.`) : paint(32, `${results.length ? '\n' : ''}✓ No draft leftovers found.`));
  }
  return leaks ? 1 : 0;
}

// Runs as a command also when npm calls it through a symlink. In a browser there is no process, so only check() is loaded.
if (globalThis.process?.versions?.node && process.argv[1]) {
  const [{ default: fs }, { pathToFileURL }] = await Promise.all([import('node:fs'), import('node:url')]);
  if (fs.existsSync(process.argv[1]) && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
    try { process.exitCode = main(process.argv.slice(2), fs); }
    catch (e) { console.error(`draftleak: ${e.message}`); process.exitCode = 2; }
  }
}
