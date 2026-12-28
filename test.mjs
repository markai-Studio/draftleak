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

test('leaves normal text alone', () => {
  for (const l of [
    "Here's the recipe:", 'Here is what we learned.', 'Photo: Jane Doe / Unsplash', 'Foto: Ana Ruiz', 'Note: doors open at 8.', 'Hours: 9 to 5',
    'TODO INCLUIDO desde 99 €', 'LO TENEMOS TODO', 'ESTO ES TODO: gracias', 'We found it [1] and he said "teh" [sic].', '[VIDEO] Watch it now',
    '#bakery #freshbread', '¿Quieres que te llamemos?', 'Would you like me to call you?', 'Aquí tienes tres ideas para el fin de semana:', 'Ecco tre idee:',
    'Size XXL and XXXL back in stock', 'Los XXX Juegos', 'The NBA draft: a story of two teams', 'I <3 this', 'Said Ana [name withheld], 34.', 'Marta [nombre ficticio] tiene 40 años', 'Marco [nome di fantasia], 50 anni', 'We met [there] on Monday', 'Enlace en bio [ver perfil]',
    'Would you like me to post it to your address?', 'If you want, I can also send you a free sample.', 'Se vuoi, posso prenotare per te.',
  ]) assert.deepEqual(check(l), [], l);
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
  assert.equal(run('', 'does-not-exist.txt').status, 2);
  assert.equal(run('x', '--nope').status, 2);
  assert.equal(JSON.parse(run('Photo: none', '--json').stdout)[0].kind, 'internal note');
});

test('stays fast on hostile input', () => {
  const start = Date.now();
  for (const s of ['[', '{{', '<a', '**a', '<!', 'here is a ', '¿quieres que haga ']) check(s.repeat(5000));
  assert.ok(Date.now() - start < 2000);
});
