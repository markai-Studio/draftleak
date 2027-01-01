import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check } from './draftleak.mjs';

const blocks = (t, o) => check(t, o).filter((x) => !x.warn).map((x) => x.kind);

const LEAKS = {
  'chatbot reply': [
    "Here's a shorter version of your caption:", "Sure! Here's your Instagram caption:", 'Here is the revised text:',
    'As an AI language model, I cannot browse.', 'If you want, I can also create an even snappier version with punchy stats.',
    'Would you like me to adjust the tone?', '¡Claro! Aquí tienes el texto para Instagram:', '¿Quieres que lo adapte a una versión más corta?',
    'Certo! Ecco la didascalia:', 'Vuoi che ti prepari una versione più breve?', 'Como modelo de lenguaje, no puedo opinar.',
    'Here are three caption options:', "As an AI, I don't have opinions.", 'Si quieres, puedo hacerte una versión más corta.', 'Se vuoi, posso creare anche una versione per LinkedIn.',
  ],
  'AI residue': ['Sales grew 12% :contentReference[oaicite:0]{index=0}', 'It opened in 1931【4†source】.', 'https://example.com/?utm_source=chatgpt.com'],
  'empty placeholder': ['Hi [Your Name],', 'Book at [INSERT LINK]', 'Hola {{first_name}}', 'Dear *|FNAME|*,', 'Te esperamos en [ciudad]', 'Vieni in [indirizzo]', 'Lorem ipsum dolor', 'Only $XX today', 'Hi {first_name},', 'Hi <Name>,',
    'Reserva con [nombre del local].', 'Ven a [nombre de tu negocio]', '[Insert your best offer here]', 'Vieni da [nome del ristorante]', 'Desde [precio de la oferta]', '[your restaurant]', '[inserta aquí tu horario]'],
  'to-do': ['TODO: check the price', 'FIXME before Friday'],
  'internal note': ['Photo: none', 'Foto: ninguna', 'Caption (US): Fresh bread', 'Hook: You are doing it wrong', 'Imagen: diseño gráfico, sin fotos', 'Foto: nessuna'],
  'raw markup': ['This is **huge**', '## Big news', 'Line one<br>line two', '<!-- check with Ana -->'],
};
for (const [kind, lines] of Object.entries(LEAKS)) {
  test(`blocks: ${kind}`, () => { for (const l of lines) assert.deepEqual(blocks(l), [kind], l); });
}

// The question a chatbot leaves at the end, and the ones a business asks its readers.
const OFFERS = {
  English: [
    'Would you like me to make it shorter?', 'Do you want me to make this a bit more casual?', 'Want me to rewrite it?', 'Would you like me to rephrase this?',
    'Want me to make the caption sound more professional?', 'Do you want me to adapt it for LinkedIn?', 'Would you like me to add some emojis?',
    'Want me to suggest a few variations?', "Let me know if you'd like me to change the tone.", "If you'd like, I can make it punchier.", 'Fresh bread at 7. Want me to translate it?',
  ],
  Spanish: [
    '¿Quieres que lo haga más corto?', '¿Quieres que lo haga ligeramente más formal?', '¿Quieres que lo haga un poco más formal?', '¿Quieres que lo reescriba?', '¿Te gustaría que lo hiciera más cercano?',
    '¿Prefieres que suene más natural?', '¿Quiere que cambie el tono?', '¿Quieres que añada emojis?', '¿Quieres que te proponga otras versiones?',
    '¿Quieres que lo convierta en un hilo?', 'Avísame si quieres que lo haga más breve.', 'Si quieres, puedo hacerlo más corto.', 'Pan recién hecho. ¿Quieres que te lo traduzca?',
  ],
  Italian: [
    'Vuoi che lo renda più breve?', 'Vuoi che lo renda un po’ più formale?', "Vuoi che lo renda un po' più formale?", 'Vuoi che te lo riscriva?', 'Vorresti che lo rendessi più coinvolgente?',
    'Preferisci che lo accorci?', 'Vuole che la renda più semplice?', 'Vuoi che cambi il tono?', 'Vuoi che aggiunga qualche hashtag?', 'Vuoi che ne faccia una versione più corta?',
    'Vuoi che lo adatti per Instagram?', 'Fammi sapere se vuoi che lo renda più diretto.', 'Se vuoi, posso renderlo più breve.', 'Pane appena sfornato. Vuoi che lo traduca?', '"Vuoi che lo renda leggermente più breve?"',
  ],
};
const QUESTIONS = {
  English: [
    'Would you like a free trial?', 'Do you want to make it shorter?', 'Want me to call you?', 'Would you like me to send it to your email?', 'Would you like us to make it longer?',
    'Do you want me to add a candle to your cake?', 'Want me to give you the short version?', 'Would you like me to make it gluten free?', 'How do you want me to rewrite it?', 'Want a bigger print?',
  ],
  Spanish: [
    '¿Quieres que te llamemos?', '¿Quieres una versión más grande?', '¿Quieres que tu texto venda más?', '¿Quieres que lo hagamos más corto?', '¿Quieres que te lo envíe a casa?',
    '¿Quieres que te dé la versión corta?', '¿Quieres que lo haga sin gluten?', '¿Quieres que tu inglés suene más natural?', '¿Quieres que cambie el tono de tu pelo?', '¿Te gustaría que te preparara un café?',
  ],
  Italian: [
    'Vuoi una stampa più grande?', 'Vuoi che ti chiamiamo?', 'Vuoi che lo rendiamo più corto?', 'Vuoi che il tuo sito sia più veloce?', 'Vuoi che ti dia la versione breve?',
    'Vuoi che te lo spedisca a casa?', 'Vuoi che lo renda senza glutine?', 'Vuoi che il tuo inglese suoni più naturale?', 'Vuoi che ti prepari un caffè?', 'Vuoi rendere la tua casa più semplice?', 'Vuoi che aggiunga una dedica alla torta?',
  ],
};
for (const lang of Object.keys(OFFERS)) {
  test(`blocks the chatbot's closing offer: ${lang}`, () => { for (const l of OFFERS[lang]) assert.deepEqual(blocks(l), ['chatbot reply'], l); });
  test(`leaves questions to the reader alone: ${lang}`, () => { for (const l of QUESTIONS[lang]) assert.deepEqual(check(l), [], l); });
}

test('leaves normal text alone', () => {
  for (const l of [
    "Here's the recipe:", 'Here is what we learned.', 'Photo: Jane Doe / Unsplash', 'Foto: Ana Ruiz', 'Note: doors open at 8.', 'Hours: 9 to 5',
    'TODO INCLUIDO desde 99 €', 'LO TENEMOS TODO', 'ESTO ES TODO: gracias', 'We found it [1] and he said "teh" [sic].', '[VIDEO] Watch it now',
    '#bakery #freshbread', '¿Quieres que te llamemos?', 'Would you like me to call you?', 'Aquí tienes tres ideas para el fin de semana:', 'Ecco tre idee:',
    'Size XXL and XXXL back in stock', 'Los XXX Juegos', 'The NBA draft: a story of two teams', 'I <3 this', 'Said Ana [name withheld], 34.', 'Marta [nombre ficticio] tiene 40 años', 'Marco [nome di fantasia], 50 anni', 'We met [there] on Monday', 'Enlace en bio [ver perfil]',
    'Would you like me to post it to your address?', 'If you want, I can also send you a free sample.', 'Se vuoi, posso prenotare per te.',
  ]) assert.deepEqual(check(l), [], l);
});

test('blocks blanks of several words, whatever comes after them', () => {
  for (const blank of [
    '[nombre del cliente]', '[nombre y apellidos]', '[nombre completo]', '[número de pedido]', '[correo electrónico]', '[tu nombre]',
    '[customer name]', "[customer's name]", '[name of the customer]', '[order number]', '[Your Name]',
    '[nome del cliente]', '[nome e cognome]', "[nome dell'azienda]", "[numero d'ordine]", '[il tuo nome]',
  ]) for (const after of [': gracias', ', thanks', '. Grazie', ':', '', ' x', '; x', '! x']) {
    for (const before of ['Hola, ', '']) assert.deepEqual(blocks(before + blank + after), ['empty placeholder'], before + blank + after);
  }
  for (const l of ['Hola [nombre], gracias.', 'Hola [nombre]: gracias.', 'Hi [name]: thanks', 'Ciao [nome]: grazie', '[Nombre][Apellido]', 'Hi [First name][Last name]:']) assert.deepEqual(blocks(l), ['empty placeholder'], l);
});

test('leaves links, checkboxes, notes and asides in brackets alone', () => {
  for (const markdown of [true, false]) for (const l of [
    '[nombre del cliente]: https://a.b/c', '[your name]: <https://a.b> "Title"', '  [link]: /about', '[sito web]: ./pagina.md', '[link]: page.html', '[tu correo]: mailto:a@b.co',
    'Read [our guide][link] today', 'Lee [la guía][enlace]: es corta', '[customer name][1]', '[link][]', 'See [link].\n\n[link]: https://a.b', '[Website][link]\n[link]: https://a.b',
    '- [ ] nombre', '- [x] done', 'Dato [1]: fuente', 'Dato [1], [2].', '[^1]: nota', 'He said "teh" [sic]: odd', 'Uno [...]: dos', 'Uno […], dos',
    'Ana [name withheld]: "yes"', 'Marta [nombre ficticio]: «sí»', 'Marco [nome di fantasia]: sì', '[risas]: jaja', '[Applause]: thanks', '[ver perfil]: abajo', '[Client]: I loved it', '[Cliente]: me encantó',
    'Then [the order] arrived', 'Llegó [y la fecha] cambió',
  ]) assert.deepEqual(check(l, { markdown }), [], l);
  assert.deepEqual(check('See [customer name](docs.html)', { markdown: true }), []);
  assert.deepEqual(check('See [customer name](https://a.b)', { markdown: true }), []);
});

test('Markdown files keep their Markdown', () => {
  const md = '---\ncaption: x\n---\n# Title\n\n**bold** and [a link](https://a.b)\n\n- [x] done\n\n```\nTODO: in code\n```\n\nUse `{{name}}` here.';
  assert.deepEqual(check(md, { markdown: true }), []);
  assert.deepEqual(blocks('# Title\n\nHi [Your Name]', { markdown: true }), ['empty placeholder']);
});

test('warnings do not block, and --allow silences a line', () => {
  assert.equal(check('Venue TBD')[0].warn, true);
  assert.deepEqual(check('Photo: none', { allow: [/^photo/i] }), []);
});

test('reports line and column', () => {
  const [x] = check('Fine\nHi [Your Name]');
  assert.deepEqual([x.line, x.column], [2, 4]);
});

test('command line exit codes', () => {
  const run = (input, ...a) => spawnSync(process.execPath, [fileURLToPath(new URL('./draftleak.mjs', import.meta.url)), ...a], { input, encoding: 'utf8' });
  assert.equal(run('Fresh bread every morning.').status, 0);
  assert.equal(run('Photo: none').status, 1);
  assert.equal(run('Hola, [nombre del cliente]: gracias por tu compra.').status, 1);
  assert.equal(run('', 'does-not-exist.txt').status, 2);
  assert.equal(run('x', '--nope').status, 2);
  assert.equal(JSON.parse(run('Photo: none', '--json').stdout)[0].kind, 'internal note');
});

test('stays fast on hostile input', () => {
  const start = Date.now();
  for (const s of ['[', '{{', '<a', '**a', '<!', 'here is a ', '¿quieres que haga ', 'vuoi che ne faccia ', '. want me to add ', '" * ', '[nombre]:', '[name][name]', '[a]: a.']) check(s.repeat(5000));
  assert.ok(Date.now() - start < 2000);
});
