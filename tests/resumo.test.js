import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('card 1: o resumo do resultado e o "Salvar receita" ficam junto da mistura, antes do modelo', () => {
  const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const card = h.slice(h.indexOf('id="h-mix"'), h.indexOf('id="h-target"'));
  for (const id of ['miniT', 'miniM', 'miniDe', 'btnSave']) assert.ok(card.includes(`id="${id}"`), id);
  assert.ok(card.indexOf('id="btnSave"') < card.indexOf('id="model"'));
  assert.equal(h.split('id="btnSave"').length, 2, 'um botão só');
});
