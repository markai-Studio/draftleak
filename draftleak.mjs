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

// These only count next to a word that names a field: [nombre y apellidos], [order number], but not [the order].
const EXTRA = new Set('y e s d apellidos completo completa mail electrónico electronico order booking invoice pedido reserva factura ordine prenotazione fattura'.split(' '));
const HEAD = new Set('name names surname number date address nombre apellido número numero fecha dirección direccion correo nome cognome data indirizzo'.split(' '));

// Openings that give a blank away whatever comes next: [insert your best offer], [nombre del local], [nome del ristorante].
// The second line keeps real editor's notes out: [name withheld], [nombre ficticio].
const BLANK_START = /^(?:(?:insert|enter|your|inserta|insertar|inserte|escribe|pon|tu|tus|inserisci|scrivi|il tuo|la tua|tuo|tua)|(?:name|date|link|price|address|title|number|nombre|fecha|hora|enlace|precio|direcci[oó]n|t[ií]tulo|n[uú]mero|nome|data|ora|prezzo|indirizzo|titolo|numero) (?:of|for|to|here|de|del|al|aqu[ií]|di|dello|della|dell|qui))(?=\s|['’]|$)/iu;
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

// The chatbot's closing offer to whoever asked for the text: "Vuoi che lo renda più breve?"
// "Do you want me to…" alone is not enough ("…me to call you?"): it must also offer to change a text.
// START: the offer may close a paragraph, not only stand on its own line.
const START = '(?<=(?:^|[.!?…:;)»”"—–]\\s)[^\\p{L}\\p{N}]{0,6})';
const NETWORK = 'instagram|linkedin|facebook|tiktok|threads|twitter';
const OFFERS = [
  // English
  {
    ask: `${START}(?:(?:and|also|or|so),? )?(?:(?:would you (?:like|prefer)|do you want|want|(?:(?:just )?let me know )?if you(?:['’]d| would)? (?:like|want|prefer)) me to|if you(?:['’]d| would)? (?:like|want|prefer),? i can) (?:(?:also|even) )?`,
    does: [
      `(?:make|keep) (?:it|this|that|(?:the|this|your) (?:caption|post|text|copy|draft|tone|headline|intro|hook|paragraph|version)) (?:(?:a|bit|little|slightly|even|much|sound|feel|read) ){0,4}(?:shorter|longer|punchier|snappier|catchier|funnier|wittier|simpler|friendlier|clearer|(?:more|less) (?:formal|casual|professional|conversational|friendly|persuasive|playful|engaging|concise|direct|personal|detailed|technical|emotional|salesy|natural|humorous|fun|creative))`,
      '(?:rewrite|rephrase|reword|paraphrase|proofread|shorten|condense|translate) (?:it|this|that)',
      '(?:rewrite|rephrase|reword|paraphrase|proofread|shorten|condense|translate|adjust|adapt|change|tweak|edit|polish|refine|trim|expand) (?:the|this|your) (?:caption|post|text|copy|draft|tone|headline|intro|hook|paragraph|wording)',
      `(?:adapt|adjust|tailor|tweak|turn|convert|optimi[sz]e|format) (?:it|this) (?:for|to|into) [^.!?]{0,40}(?:${NETWORK}|thread|carousel|tone|audience|platform)`,
      '(?:add|include|suggest|give|try|draft|write|create|generate|provide|make|prepare|come up with) (?!(?:you )?the )[^.!?]{0,60}(?:versions?|variations?|hashtags?|emojis?|captions?|headlines?|taglines?|call[- ]to[- ]action)',
    ],
  },
  // Spanish
  {
    ask: `(?:¿|${START})(?:(?:y|o|tambi[eé]n),? )?(?:(?:(?:av[ií]same|dime) )?(?:si )?(?:quieres?|quer[eé]s|prefieres?|(?:te|le) gustar[ií]a) que (?:yo )?(?:tambi[eé]n )?|si (?:lo )?(?:quieres?|prefieres?),? (?:tambi[eé]n )?puedo )`,
    does: [
      '(?:(?:te )?l[oa] (?:haga|hiciera|vuelva)|l[oa] deje|(?:hac[eé]r|volv[eé]r|dej[aá]r)(?:te)?l[oa]|(?:haga|hiciera|hacer) (?:el|la|este|esta) (?:texto|post|copy|publicaci[oó]n|descripci[oó]n)|suene|sonara) (?:(?:un|poco|algo|ligeramente|a[uú]n|mucho) ){0,2}(?:m[aá]s|menos) (?:cort[oa]|breve|larg[oa]|formal|informal|cercan[oa]|profesional|divertid[oa]|persuasiv[oa]|direct[oa]|conversacional|llamativ[oa]|emotiv[oa]|emocional|comercial|sencill[oa]|concis[oa]|natural|t[eé]cnic[oa]|juvenil|coloquial|creativ[oa]|impactante|detallad[oa]|amigable|din[aá]mic[oa])',
      '(?:(?:te )?l[oa] (?:reescriba|reescribiera|reformule|reformulara|parafrasee|acorte|acortara|traduzca|tradujera)|(?:reescrib[ií]r|reformul[aá]r|acort[aá]r|traduc[ií]r)(?:te)?l[oa])',
      '(?:te )?(?:reescriba|reformule|acorte|traduzca|ajuste|ajustara|cambie|cambiara|adapte|modifique|corrija|pula|reescribir|reformular|acortar|traducir|ajustar|cambiar|adaptar|modificar) (?:el|la|este|esta) (?:texto|post|copy|caption|publicaci[oó]n|descripci[oó]n|titular|p[aá]rrafo|redacci[oó]n|tono(?! de )(?! del (?!texto|post|copy)))',
      `(?:(?:te )?l[oa] (?:adapte|adaptara|ajuste|ajustara|convierta|convirtiera|optimice)|(?:adapt[aá]r|ajust[aá]r|convert[ií]r|optimiz[aá]r)(?:te)?l[oa]) (?:a|para|en) [^.!?]{0,40}(?:${NETWORK}|hilo|carrusel|tono|p[uú]blico|red social)`,
      '(?:(?:te|le|lo) ){0,2}(?:d[eé]|diera|proponga|propusiera|sugiera|escriba|redacte|prepare|haga|cree|genere|a[ñn]ada|a[ñn]adiera|agregue|agregara|incluya|ponga|pruebe|(?:dar|proponer|sugerir|escribir|redactar|preparar|hacer|crear|generar|a[ñn]adir|agregar|incluir)(?:te|le)?) (?!la |las )[^.!?]{0,60}(?:versi[oó]n|versiones|variaciones|hashtags?|emojis?|captions?|titulares|llamada a la acci[oó]n|tono m[aá]s)',
    ],
  },
  // Italian
  {
    ask: `${START}(?:(?:e|o|oppure|certo|perfetto),? )?(?:(?:(?:fammi sapere|dimmi) )?(?:se )?(?:vuoi|vuole|vorresti|vorrebbe|preferisci|preferisce|desideri|desidera|(?:ti|le) piacerebbe) che (?:io )?|se (?:vuoi|vuole|preferisci|preferisce),? posso (?:anche )?)`,
    does: [
      '(?:(?:te )?l[oa] (?:renda|rendessi|faccia|facessi)|(?:render|far)(?:te)?l[oa]|(?:renda|rendessi|rendere) (?:il|la|questo|questa) (?:testo|post|copy|didascalia|descrizione|bozza|tono)|suoni|suonasse) (?:(?:un|po[\'’]|poco|ancora|molto|leggermente) ?){0,3}(?:pi[uù]|meno) (?:brev[ei]|cort[oa]|lung[oa]|formale|informale|professionale|amichevole|coinvolgente|persuasiv[oa]|dirett[oa]|semplice|concis[oa]|sintetic[oa]|accattivante|colloquiale|emozionale|emotiv[oa]|ironic[oa]|divertente|tecnic[oa]|naturale|commerciale|incisiv[oa]|dettagliat[oa]|discorsiv[oa]|scorrevole|creativ[oa])',
      '(?:(?:te )?l[oa] (?:riscriva|riscrivessi|riformuli|riformulassi|parafrasi|accorci|accorciassi|traduca|traducessi)|(?:riscriver|riformular|accorciar|tradur)(?:te)?l[oa])',
      '(?:ti )?(?:riscriva|riformuli|accorci|traduca|modifichi|modificassi|cambi|cambiassi|adatti|corregga|sistemi|riscrivere|riformulare|accorciare|tradurre|modificare|cambiare|adattare) (?:il|la|questo|questa) (?:testo|post|copy|caption|didascalia|descrizione|bozza|titolo|paragrafo|tono(?! d[ie] )(?! del(?:la)? (?!testo|post|copy|didascalia)))',
      `(?:(?:te )?l[oa] (?:adatti|adattassi|trasformi|trasformassi|converta|ottimizzi)|(?:adattar|trasformar|convertir|ottimizzar)(?:te)?l[oa]) (?:a|ad|al|per|in) [^.!?]{0,40}(?:${NETWORK}|thread|carosello|tono|pubblico|social)`,
      '(?:(?:te|ti|gli|le|ne|lo) ){0,2}(?:dia|dessi|proponga|proponessi|suggerisca|scriva|scrivessi|prepari|preparassi|faccia|facessi|crei|creassi|generi|aggiunga|aggiungessi|includa|inserisca|provi|(?:dar|proporr|suggerir|scriver|preparar|far|crear|generar|aggiunger|includer|inserir)(?:e|ti|gli|ne)) (?!la |le )[^.!?]{0,60}(?:version[ei]|variazioni|hashtag|emoji|caption|didascali[ae]|call to action|invito all[\'’]azione|tono pi[uù])',
    ],
  },
].map(({ ask, does }) => ['chatbot reply', `${ask}(?:${does.join('|')})${E}`]);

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
  ...OFFERS,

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

function isBlank(inside, braces = false) {
  if (EDITOR_NOTE.test(inside)) return false;
  if (!braces && BLANK_START.test(inside.replace(/[_-]+/g, ' '))) return true;
  const words = inside.toLowerCase().split(/[\s_/'’-]+/).filter(Boolean);
  if (!words.length || !words.every((w) => FIELD.has(w) || EXTRA.has(w))) return false;
  return words.every((w) => FIELD.has(w)) || (!/^[ye]$/.test(words[0]) && words.some((w) => HEAD.has(w)));
}

// A Markdown link definition: [text]: https://… A colon alone is not enough: "Hi [customer name]: thanks" is a blank.
const DEFINITION = /^[\s>]*\[([^\][]{1,200})\]:\s*(?:<|[a-z][a-z\d+.-]*:\S|www\.|[#/]\S|\.{1,2}\/|[\w/-][\w./-]*\.[a-z])/i;
const label = (s) => s.trim().toLowerCase().replace(/\s+/g, ' ');

// [Your Name], {nombre}, <City Name>… but not [1], [sic], a [link](…), a [link][ref] or an HTML <title>
function blanks(line, defined) {
  const start = line.match(/^[\s>*_-]*/)[0].length;
  const all = [...line.matchAll(/\[([^\][]{2,60})\]|(?<![{$])\{([^{}]{2,60})\}|<(\p{Lu}[^<>]{1,60})>/gu)];
  const blank = all.map((m) => isBlank((m[1] ?? m[2] ?? m[3]).trim(), Boolean(m[2])) && !(m[1] && defined.has(label(m[1]))));
  return all.filter((m, i) => {
    if (!blank[i]) return false;
    if (!m[1]) return true;
    const end = m.index + m[0].length;
    if (line[end] === '(') return false;
    // [text][ref] is a link; [First name][Last name] is two blanks.
    if (line[end] === '[' && !(all[i + 1]?.index === end && blank[i + 1])) return false;
    if (line[m.index - 1] === ']' && !(i && all[i - 1].index + all[i - 1][0].length === m.index && blank[i - 1])) return false;
    // "[Client]: I loved it" opening a line is a label, not a blank.
    return !(line[end] === ':' && m.index === start && /^\s*[^\s_-]+\s*$/.test(m[1]) && /\S/.test(line.slice(end + 1, end + 40)));
  });
}

/** Returns [{ line, column, kind, text, warn }]. `markdown: true` when the text will be rendered as Markdown. */
export function check(text, { markdown = false, allow = [] } = {}) {
  const found = [];
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  // Front matter (the "title: …" block on top of a Markdown post) is data, not text.
  const front = markdown && lines[0].trim() === '---' && /^[\w-]+:/.test(lines[1] || '') ? lines.indexOf('---', 1) : -1;
  const defined = new Set(lines.map((l) => l.match(DEFINITION)).filter(Boolean).map((m) => label(m[1])));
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
    for (const m of blanks(line, defined)) add(m, 'empty placeholder');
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
