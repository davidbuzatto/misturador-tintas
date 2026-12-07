import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { STORAGE_KEY } from '../js/state/store.js';

const ler = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('tema: as cores escuras são as mesmas pelo sistema e pela escolha da pessoa', () => {
  const css = ler('css/styles.css');
  const doSistema = css.match(/prefers-color-scheme:dark\)\{:root:not\(\[data-theme="light"\]\)\{([^}]*)\}/);
  const escolhido = css.match(/^:root\[data-theme="dark"\]\{([^}]*)\}/m);
  assert.ok(doSistema && escolhido);
  assert.equal(doSistema[1], escolhido[1]);
});

test('tema: o index.html aplica a escolha antes do CSS, lendo a mesma chave do app, e oferece as três opções', () => {
  const h = ler('index.html');
  assert.ok(h.includes(`localStorage.getItem('${STORAGE_KEY}')`));
  assert.ok(h.indexOf('dataset.theme') < h.indexOf('css/styles.css'));
  for (const v of ['value=""', 'value="light"', 'value="dark"']) assert.ok(h.includes(v), v);
});
