#!/usr/bin/env node
'use strict';
// Local fake of the AWE model-feed JSON (shape from the official PDF) to test build.js end-to-end without credentials:
//   node scripts/fake-feed.js &   then   AWE_FEED_URL='http://127.0.0.1:9099/feed?category={category}' node build.js
const http = require('http');
const mk = (id, cat, status, extra = {}) => ({
  performerId: id, status, ethnicity: 'latin', category: cat, country: 'CO', bannedCountries: ['DE', 'US:CA'],
  chatRoomUrl: 'https://ptosrd.com/?siteId=jasmin&categoryName=girl&pageName=freechat&performerName=' + id + '&prm[psid]=FAKE&prm[pstool]=213_1&prm[psprogram]=revs',
  profilePictureUrl: { size320x240: 'http://img.example.invalid/' + id + '_320x240.jpg', size800x600: 'http://img.example.invalid/' + id + '_800x600.jpg' },
  details: { modelRating: '4.2', chargeAmount: '1.99', streamQuality: '9', about: { biography: 'Hi! I&#039;m a test model &amp; I like <b>music</b>.', turnsOn: 'Gentlemen', turnsOff: 'Rude people' }, languages: ['english', 'spanish'], appearances: ['stockings', 'tatoo'], willingnesses: ['dancing'] },
  persons: [{ sex: 'female', age: '24', body: { build: 'average', hairColor: 'black' } }], ...extra,
});
http.createServer((req, res) => {
  const cat = new URL(req.url, 'http://x').searchParams.get('category') || 'girl';
  const rows = cat === 'girl' ? ['Test_Girl1', 'Ana Maria', 'ÉlodieB', 'BadOne'].map((n, i) => mk(n, 'girl', i === 3 ? 'offline' : 'free_chat')) : [mk('T' + cat, cat, 'member_chat')];
  rows.push(mk('Minor_Check', cat, 'free_chat', { persons: [{ sex: 'female', age: '17' }] }));   // must be filtered out
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ status: 'OK', errorCode: 0, data: { models: rows } }));
}).listen(9099, '127.0.0.1', () => console.log('fake feed on :9099'));
