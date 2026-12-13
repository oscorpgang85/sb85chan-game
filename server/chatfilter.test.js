// node server/chatfilter.test.js — szybki test filtra czatu
const assert = require('assert');
const { censor } = require('./chatfilter.js');
const blocked = ['nigger', 'NIGGA', 'n1gg4', 'niiiiggaaa', 'n i g g a', 'n.i.g.g.a', 'niggers lol', 'czarnuch', 'Czarnuchy', 'fag', 'faggot', 'pedał', 'cwel', 'kys', 'kill yourself', 'zabij się', 'heil hitler', 'Sieg Heil', 'tranny', 'retarded', 'ni\u200bgga', 'n\u0336i\u0336g\u0336g\u0336a\u0336', 'nіgga', 'ｎｉｇｇａ'];
for (const t of blocked) assert(!/[a-z0-9]{3}/i.test(censor(t).replace(/\b(lol)\b/, '')), 'nie ocenzurowano: ' + t + ' → ' + censor(t));
const ok = ['ani grosza', 'kurwa mać', 'Nigeria', 'siema co tam', 'zabij go w grze', 'kill the boss', 'pedałuję na rowerze', 'nie gadaj', 'spicy chips', 'fajny sklep', 'kocham króliki'];
for (const t of ok) assert.strictEqual(censor(t), t, 'fałszywy alarm: ' + t + ' → ' + censor(t));
assert.strictEqual(censor('siema nigga co tam'), 'siema ***** co tam');
console.log('chatfilter OK');
