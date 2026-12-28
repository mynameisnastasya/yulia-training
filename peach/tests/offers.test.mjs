import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { messageRoute, screen } from '../../bot/flow.mjs';

// Run from a checkout of main, where the existing Telegram bot is a sibling.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const cards = [...html.matchAll(/<article class="offer[\s\S]*?<\/article>/g)].map(m=>m[0]);
const text = value => value.replace(/<[^>]+>/g,'').replaceAll('&nbsp;', ' ').replace(/\s+/g, ' ').trim();

test('Каждая карточка ведёт к нужному формату с тем же сроком и ценой в боте', () => {
  assert.equal(cards.length,4);
  const ids = new Set();
  for(const card of cards) {
    const [, id, route] = card.match(/data-order="(\w+)" href="https:\/\/t\.me\/YuliaPeachBot\?start=(\w+)"/);
    ids.add(id);
    assert.equal(id,route);
    const price = text(card.match(/<div class="price">(.+?)<\/div>/)[1]);
    const botRoute = messageRoute('/start ' + route);
    assert.equal(botRoute,id);
    assert.ok(text(screen(botRoute).caption).includes(price),price);
    for(let place=0;place<3;place++) {
      for(let goal=0;goal<5;goal++) {
        const payload = [id,place,goal].join('_');
        const order = messageRoute('/start ' + payload);
        assert.equal(order, 'order_' + payload);
        const view = screen(order);
        assert.ok(text(view.caption).includes(price));
        const draft = view.reply_markup.inline_keyboard.flat().find(b=>b.copy_text);
        assert.ok(draft.copy_text.text.includes(price.split(' / ')[0]));
      }
    }
  }
  assert.deepEqual([...ids], ['club','live','plan','coach']);
});
