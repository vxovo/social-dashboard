// Run: node test.js            checks the export reader against made-up data
//      node test.js some-dir   also writes made-up exports there, to try the page with
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');

const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const core = /<script id="core">([\s\S]*?)<\/script>/.exec(page)[1];
const { readZip, loadExport, loadAll, followCompare, byMonth, topWho, chatList, fixText } =
  new Function(core + '; return { readZip, loadExport, loadAll, followCompare, byMonth, topWho, chatList, fixText };')();

const garble = s => Buffer.from(s, 'utf8').toString('latin1'); // what Instagram does to text
const at = (y, m, d = 5, h = 12) => Math.floor(new Date(y, m - 1, d, h) / 1000);
const follow = (name, t) => ({ title: '', media_list_data: [], string_list_data: [{ href: `https://www.instagram.com/${name}`, value: name, timestamp: t }] });

const chat = (title, n, y) => ({
  participants: [{ name: title }, { name: 'Test Me' }], title,
  messages: Array.from({ length: n }, (_, i) => ({
    sender_name: i % 3 ? 'Test Me' : title, timestamp_ms: at(y, 1 + i % 12, 1 + i % 28, (i * 7) % 24) * 1000,
    ...(i === 1 ? { photos: [{ uri: 'your_instagram_activity/messages/inbox/amy_1/photos/x.jpg' }] } : { content: garble(`hello ${i} 🎉 <b>not bold</b>`) }),
  })),
});
const A = 'your_instagram_activity/', C = 'connections/followers_and_following/';
const files = {
  [C + 'followers_1.json']: [follow('amy', at(2023, 1)), follow('bob', at(2023, 3)), follow('fan_1', at(2024, 6))],
  [C + 'following.json']: { relationships_following: [
    { title: 'Amy', string_list_data: [{ href: 'https://www.instagram.com/_u/amy', timestamp: at(2022, 2) }] }, // new layout
    follow('bob', at(2022, 3)), follow('celeb', at(2022, 4))] },
  [A + 'likes/liked_posts.json']: [
    { title: 'amy', string_list_data: [{ href: 'https://www.instagram.com/p/1/', value: garble('👍'), timestamp: at(2023, 5) }] },
    { timestamp: at(2024, 5), media: [], fbid: '1', label_values: [{ label: 'URL', value: 'https://www.instagram.com/p/2/', href: 'https://www.instagram.com/p/2/' },
      { title: 'Owner', dict: [{ title: '', dict: [{ label: 'Name', value: 'Amy A' }, { label: 'Username', value: 'amy' }] }] }] }],
  [A + 'comments/post_comments_1.json']: [{ media_list_data: [], string_map_data: { Comment: { value: garble('café') }, 'Media Owner': { value: 'bob' }, Time: { timestamp: at(2024, 2) } } }],
  [A + 'media/posts_1.json']: [{ media: [{ uri: 'media/a.jpg', creation_timestamp: at(2024, 3), title: 'sunset' }] }],
  [A + 'messages/inbox/amy_1/message_1.json']: chat('Amy', 90, 2023),
  [A + 'messages/inbox/amy_1/message_2.json']: chat('Amy', 10, 2024),
  [A + 'messages/inbox/gone_1/message_1.json']: chat('Instagram User', 4, 2024),
  [A + 'messages/inbox/gone_2/message_1.json']: chat('Instagram User', 5, 2024),
  'logged_information/something_new_1.json': { future_layout: [{ title: 'x y', string_map_data: { Thing: { value: 'kept' }, Time: { timestamp: 0 } } }] },
  'broken.json': '{oops',
  'media/a.jpg': 'JPEG BYTES a', 'media/reels/left_over.mp4': 'MP4 BYTES', 'files/logo.png': 'not yours',
  [A + 'messages/inbox/amy_1/photos/x.jpg']: 'JPEG BYTES x',
};

// Same layout as real HTML exports, checked against public samples
const box = (head, body, foot = '') => `<div class="pam _3-95 _2ph- _a6-g uiBoxWhite noborder">${head && `<h2 class="_3-95 _2pim _a6-h _a6-i">${head}</h2>`}<div class="_3-95 _a6-p">${body}</div>${foot && `<div class="_3-94 _a6-o">${foot}</div>`}</div>`;
const doc = (title, ...boxes) => `<html><head><meta charset="utf-8"><title>${title}</title><style>a{}</style></head><body><main>${boxes.join('')}</main></body></html>`;
const link = (name, date, u = '') => `<div><div><a target="_blank" href="https://www.instagram.com/${u}${name}">${name}</a></div><div>${date}</div></div>`;
const cell = (k, v) => `<tr><td colspan="2" class="_2pin _a6_q">${k}<div><div>${v}</div></div></td></tr>`;
const pair = (k, v) => `<tr><td class="_2pin _a6_q">${k}</td><td class="_2pin _2piu _a6_r">${v}</td></tr>`;
const say = (who, text, date) => box(who, `<div><div></div><div>${text}</div><div></div></div>`, date);
const htmlFiles = {
  'start_here.html': doc('Start', box('', 'menu')),
  [C + 'followers_1.html']: doc('Followers', box('', link('amy', 'May 31, 2024 12:20 pm')), box('', link('fan_1', 'May 1, 2024 12:05 am'))),
  [C + 'following.html']: doc('Following', box('amy', link('amy', 'May 31, 2023 1:00 pm', '_u/')), box('celeb', link('celeb', '2 Sept 2023, 18:30', '_u/'))),
  [A + 'likes/liked_posts.html']: doc('Likes', box('amy', '<div><div><a href="https://www.instagram.com/p/1/">👍</a></div><div>Jan 5, 2024 9:00 am</div></div>')),
  [A + 'comments/post_comments_1.html']: doc('Comments', box('', `<table>${cell('Comment', 'café &lt;b&gt;x&lt;/b&gt;')}${cell('Media Owner', 'bob')}${pair('Time', 'Feb 5, 2024 9:00 am')}</table>`)),
  [A + 'messages/inbox/amy_1/message_1.html']: doc('Amy',
    say('Amy', 'hi 🎉<ul class="_a6-q"><li>❤ Test Me</li></ul>', 'Mar 5, 2024 9:00 am'), say('Test Me', '<a href="../photos/x.jpg"><img src="../photos/x.jpg"></a>', 'Mar 5, 2024 9:01 am'),
    say('Amy', '<audio controls src="audio/v.mp4">Click for audio</audio>', 'Mar 5, 2024 8:59 am')),
  [A + 'media/reels.html']: doc('Reels', box('My reel', '<div><a href="media/reels/r%201.mp4"><video src="media/reels/r%201.mp4"><a href="media/reels/r%201.mp4">Click for video</a></video></a></div>', 'Mar 6, 2024 9:00 am')),
  [A + 'messages/inbox/amy_1/photos/x.jpg']: 'x', [A + 'messages/inbox/amy_1/audio/v.mp4']: 'v', 'media/reels/r 1.mp4': 'r',
  'other/new_layout.html': '<html><body><p>unknown</p></body></html>',
};
async function checkHtml() {
  const d = await loadExport((async function* () { for (const [p, t] of Object.entries(htmlFiles)) yield { path: p, text: async () => t }; })());
  const of = c => d.records.filter(r => r.cat === c), f = followCompare(d.records);
  const got = {
    failed: d.failed, unknown: d.unknown, me: d.me, notBack: f.notBack, fans: f.fans,
    midnight: of('Followers').find(r => r.who === 'fan_1').t === +new Date(2024, 4, 1, 0, 5),
    dayFirst: of('Following').find(r => r.who === 'celeb').t === +new Date(2023, 8, 2, 18, 30),
    noon: of('Followers').find(r => r.who === 'amy').t === +new Date(2024, 4, 31, 12, 20),
    likes: of('Likes').map(r => r.who), comments: of('Comments').map(r => [r.who, r.text, !!r.t]), messages: of('Messages').map(r => [r.who, r.text, r.mine]),
    media: d.records.flatMap(r => r.media.map(m => [r.cat, r.text, m.kind, m.file?.path])),
  };
  document.body.textContent = 'RESULT' + encodeURIComponent(JSON.stringify(got)) + 'END';
}

// HTML reading needs a real browser, so run that check in headless Edge or Chrome.
function runInBrowser() {
  const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
  if (!exe) return console.log('SKIPPED the HTML checks: no Edge or Chrome found');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-test-'));
  try {
    const file = path.join(dir, 'check.html');
    const samples = JSON.stringify(htmlFiles).replace(/</g, '\\u003c');
    fs.writeFileSync(file, `<meta charset="utf-8"><body><script>${core}\nconst htmlFiles = ${samples};\n${checkHtml}\ncheckHtml().catch(e => document.body.textContent = 'ERROR ' + e.stack);</script>`);
    const out = execFileSync(exe, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${path.join(dir, 'profile')}`, '--virtual-time-budget=3000', '--dump-dom', 'file:///' + file.replace(/\\/g, '/')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 });
    const m = /RESULT(.*?)END/.exec(out);
    assert.ok(m, out.slice(-800));
    assert.deepEqual(JSON.parse(decodeURIComponent(m[1])), {
      failed: [], unknown: 1, me: 'Test Me', notBack: ['celeb'], fans: ['fan_1'], midnight: true, dayFirst: true, noon: true,
      likes: ['amy'], comments: [['bob', 'café <b>x</b>', true]], messages: [['Amy', 'You: Photo', true], ['Amy', 'Amy: hi 🎉', false], ['Amy', 'Amy: Voice message', false]],
      media: [['Reels', 'My reel', 'video', 'media/reels/r 1.mp4'],
        ['Messages', 'You: Photo', 'image', A + 'messages/inbox/amy_1/photos/x.jpg'], ['Messages', 'Amy: Voice message', 'audio', A + 'messages/inbox/amy_1/audio/v.mp4']],
    });
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
}

const utc = (...a) => Date.UTC(...a);
const snapFiles = {
  'index.html': '<p>menu</p>', 'html/chat_history.html': '<p>same data</p>',
  'json/account.json': { 'Basic Information': { Username: 'me_snap', Name: 'Test Me', 'Creation Date': '2020-01-01 00:00:00 UTC' }, 'Login History': [{ IP: '1.2.3.4', Created: '2024-01-01 00:00:00 UTC' }] },
  'json/chat_history.json': {
    amy: [{ From: 'me_snap', 'Media Type': 'TEXT', Created: '2024-02-01 10:00:00 UTC', Content: 'hé 🎉', 'Conversation Title': null, IsSender: true, 'Created(microseconds)': 1706781600000, IsSaved: true, 'Media IDs': '' },
      { From: 'amy', 'Media Type': 'MEDIA', Created: '2024-02-01 10:01:00 UTC', Content: '', 'Conversation Title': null, IsSender: false, 'Media IDs': 'b~abc | b~gone' }],
    'group-id': [{ From: 'bob', 'Media Type': 'TEXT', Created: '2024-02-02 10:00:00 UTC', Content: 'yo', 'Conversation Title': 'Squad', IsSender: false }] },
  'json/snap_history.json': { amy: [{ From: 'amy', 'Media Type': 'IMAGE', Created: '2024-02-03 10:00:00 UTC', IsSender: false }] },
  'json/friends.json': { Friends: [{ Username: 'amy', 'Display Name': 'Amy', 'Creation Timestamp': '2021-01-01 00:00:00 UTC' }], 'Blocked Users': [{ Username: 'spam' }] },
  'json/memories_history.json': { 'Saved Media': [{ Date: '2023-07-01 00:00:00 UTC', 'Media Type': 'Image', 'Download Link': 'https://secret.example/x' }] },
  'chat_media/2024-02-01_b~abc.jpg': 'SNAP PHOTO',
};
const oldSnap = { 'Received Saved Chat History': [{ From: 'amy', 'Media Type': 'TEXT', Created: '2021-01-01 12:00:00 UTC', Text: 'old hi' }],
  'Sent Saved Chat History': [{ To: 'amy', 'Media Type': 'TEXT', Created: '2021-01-01 12:01:00 UTC', Text: 'old yo' }] };
const tiktokJson = {
  'Profile And Settings': { 'Profile Info': { ProfileMap: { userName: 'me_tok', bioDescription: 'x' } }, Follower: { FansList: [{ Date: '2023-01-01 00:00:00', UserName: 'fan' }, { Date: '2023-01-02 00:00:00', UserName: 'pal' }] },
    Following: { Following: [{ Date: '2023-01-03 00:00:00', UserName: 'pal' }, { Date: '2023-01-04 00:00:00', UserName: 'star' }] } },
  'Your Activity': { 'Watch History': { VideoList: [{ Date: '2024-01-01 00:00:00', Link: 'https://t/1' }, { Date: '2024-01-02 00:00:00', Link: 'https://t/2' }] }, Searches: { SearchList: [{ Date: '2024-01-01 00:00:00', SearchTerm: 'cats' }] } },
  'Likes and Favorites': { 'Like List': { ItemFavoriteList: [{ date: '2024-01-05 00:00:00', link: 'https://t/3' }] } },
  Comment: { Comments: { CommentsList: [{ date: '2024-01-06 00:00:00', comment: 'nice', photo: 'N/A', url: '' }] } },
  Post: { Posts: { VideoList: [{ Date: '2024-01-07 00:00:00', Link: 'https://t/4', Likes: '5' }] } },
  'Direct Message': { 'Direct Messages': { ChatHistory: { 'Chat History with pal:': [{ Date: '2024-01-08 00:00:00', From: 'me_tok', Content: 'hey' }, { Date: '2024-01-08 00:01:00', From: 'pal', Content: 'yo' }] } } },
};
const tiktokTxt = {
  'TikTok/Your Activity/Watch History.txt': 'Date: 2024-01-01 00:00:00 UTC\nLink: https://t/1\n\nDate: 2024-01-02 00:00:00 UTC\nLink: https://t/2\n',
  'TikTok/Direct Messages/Direct Messages.txt': '>>> Chat History with pal::\n2024-01-08 00:00:00 UTC me_tok: hey: you\n2024-01-08 00:01:00 UTC pal: yo\n',
  'TikTok/Odd/Odd.txt': 'nothing readable',
};

const entries = files => Object.entries(files).map(([path, v]) => ({ path, text: async () => typeof v === 'string' ? v : JSON.stringify(v), blob: async () => new Blob([v]) }));
async function checkApps() {
  // zips are recognised by content, so the names say nothing
  const d = await loadAll([{ name: 'a.zip', files: entries(files) }, { name: 'b.zip', files: entries(snapFiles) }, { name: 'c.zip', files: entries({ 'user_data_tiktok.json': tiktokJson }) }]);
  assert.deepEqual(d.apps.map(a => [a.app, a.me]), [['Instagram', 'Test Me'], ['Snapchat', 'me_snap'], ['TikTok', 'me_tok']]);
  const of = (app, cat) => d.records.filter(r => r.app === app && r.cat === cat);

  assert.deepEqual(of('Snapchat', 'Messages').map(r => [r.who, r.text, r.mine, r.t]), [['Squad', 'bob: yo', false, utc(2024, 1, 2, 10)],
    ['amy', 'amy: Photo or video', false, utc(2024, 1, 1, 10, 1)], ['amy', 'You: hé 🎉', true, utc(2024, 1, 1, 10)]]);
  assert.equal(await (await of('Snapchat', 'Messages')[1].media[0].file.blob()).text(), 'SNAP PHOTO');
  assert.equal(of('Snapchat', 'Other media').length, 0); // already shown in its chat
  assert.deepEqual(of('Snapchat', 'Snaps').map(r => [r.who, r.text, r.mine]), [['amy', 'Received image', false]]);
  assert.deepEqual([of('Snapchat', 'Friends')[0].who, of('Snapchat', 'Blocked Users')[0].who], ['amy', 'spam']);
  assert.equal(of('Snapchat', 'Logins').length, 1);
  assert.equal(of('Snapchat', 'Memories')[0].text, 'Media Type: Image'); // the private download link is left out

  const count = c => of('TikTok', c).length;
  assert.deepEqual(['Watched videos', 'Searches', 'Likes', 'Comments', 'Posts', 'Followers', 'Following'].map(count), [2, 1, 1, 1, 1, 2, 2]);
  assert.deepEqual(of('TikTok', 'Messages').map(r => [r.who, r.text, r.mine]), [['pal', 'pal: yo', false], ['pal', 'You: hey', true]]);
  const f = followCompare(d.records.filter(r => r.app === 'TikTok'));
  assert.deepEqual([f.notBack, f.fans], [['star'], ['fan']]);
  // the same name on two apps is two chats
  assert.equal(chatList([{ cat: 'Messages', app: 'A', who: 'x' }, { cat: 'Messages', app: 'B', who: 'x' }]).length, 2);

  const txt = await loadAll([{ name: 'x.zip', files: entries(tiktokTxt) }]);
  assert.deepEqual(txt.apps.map(a => [a.app, a.count, a.unknown]), [['TikTok', 4, 1]]);
  assert.ok(txt.records.some(r => r.text.endsWith(': hey: you')));
  const old = await loadAll([{ name: '', files: entries({ '0/chat_history.json': oldSnap }) }]);
  assert.deepEqual([old.apps[0].app, ...old.records.map(r => [r.who, r.text, r.mine])], ['Snapchat', ['amy', 'You: old yo', true], ['amy', 'amy: old hi', false]]);

  // one folder holding several unzipped exports, and a media-only zip next to a single app
  const under = (dir, x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [dir + k, v]));
  const mixed = await loadAll([{ name: 'all', files: entries({ ...under('all/ig/', files), ...under('all/snap/', snapFiles), 'all/tt/user_data_tiktok.json': tiktokJson }) }]);
  assert.deepEqual(mixed.apps.map(a => [a.app, a.count]).sort(), d.apps.map(a => [a.app, a.count]).sort());
  const split = await loadAll([{ name: '1.zip', files: entries({ [C + 'following.json']: [follow('bob', 1.7e9)] }) }, { name: '2.zip', files: entries({ 'media/z.jpg': 'z' }) }]);
  assert.deepEqual(split.apps.map(a => [a.app, a.count]), [['Instagram', 2]]);
  const other = await loadAll([{ name: '', files: entries({ '0/export.json': { Songs: [{ title: 'La', date: '2024-01-01' }] } }) }]);
  assert.deepEqual([other.apps[0].app, other.records[0].cat, other.records[0].text], ['Other app', 'Songs', 'La']);
}

// The promise on the page: nothing leaves, nothing is kept.
function checkPrivate() {
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(page)[1];
  for (const rule of ["default-src 'none'", "connect-src 'none'", "form-action 'none'"]) assert.ok(csp.includes(rule), rule);
  assert.doesNotMatch(csp, /https?:|\*/);
  assert.doesNotMatch(page, /\bfetch\(|XMLHttpRequest|WebSocket|RTCPeer|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|serviceWorker|caches\.|window\.open|download:|<(?:script|img|link)[^>]+(?:src|href)=/);
}

function zip(entries) {
  const parts = [], dir = [];
  let offset = 0;
  Object.entries(entries).forEach(([name, value], i) => {
    const raw = Buffer.from(typeof value === 'string' ? value : JSON.stringify(value));
    const stored = i % 4 === 0, body = stored ? raw : zlib.deflateRawSync(raw), n = Buffer.from(name);
    const h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(20, 4); h.writeUInt16LE(stored ? 0 : 8, 8);
    h.writeUInt32LE(zlib.crc32(raw), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(offset, 42);
    parts.push(h, n, body); dir.push(c, n);
    offset += 30 + n.length + body.length;
  });
  const d = Buffer.concat(dir), e = Buffer.alloc(22), count = Object.keys(entries).length;
  e.writeUInt32LE(0x06054b50); e.writeUInt16LE(count, 8); e.writeUInt16LE(count, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, d, e]);
}

(async () => {
  assert.equal(fixText(garble('é🎉')), 'é🎉');
  assert.equal(fixText('é'), 'é'); // already fine, left alone

  const bytes = zip(files);
  const d = await loadExport(readZip(new Blob([bytes])));
  const of = c => d.records.filter(r => r.cat === c);

  assert.deepEqual(d.failed, ['broken.json']);
  assert.equal(d.me, 'Test Me');
  const f = followCompare(d.records);
  assert.deepEqual([f.notBack, f.fans], [['celeb'], ['fan_1']]);
  assert.deepEqual(of('Likes').map(r => r.who), ['amy', 'amy']); // both layouts
  assert.equal(of('Comments')[0].text, 'café');
  assert.equal(of('Comments')[0].who, 'bob');
  assert.equal(of('Posts')[0].t, at(2024, 3) * 1000);
  assert.deepEqual([of('Something new')[0].text, of('Something new')[0].t], ['x y · Thing: kept', null]);
  assert.deepEqual(topWho(of('Messages')), [['Amy', 100, 'Instagram'], ['Instagram User (2)', 5, 'Instagram'], ['Instagram User', 4, 'Instagram']]);
  assert.equal(await (await of('Posts')[0].media[0].file.blob()).text(), 'JPEG BYTES a');
  assert.equal(await (await of('Messages').find(r => r.media.length).media[0].file.blob()).text(), 'JPEG BYTES x');
  assert.deepEqual(of('Other media').map(r => [r.text, r.media[0].kind]), [['left_over.mp4', 'video']]);
  const chats = chatList(d.records);
  assert.deepEqual(chats.map(c => [c.who, c.sent, c.received]), [['Amy', 66, 34], ['Instagram User (2)', 3, 2], ['Instagram User', 2, 2]]);
  assert.equal(of('Messages').filter(r => r.from === 'Amy').length, 34);
  assert.ok(of('Messages').some(r => r.text === 'You: Photo'));

  const months = byMonth(of('Likes'), [() => true]);
  assert.equal(months.length, 13); // May 2023 to May 2024, gaps filled
  assert.equal(months.reduce((n, m) => n + m.values[0], 0), 2);

  await assert.rejects(loadExport(readZip(new Blob([bytes.subarray(0, 200)]))), /not a complete zip/);
  await checkApps();
  checkPrivate();
  runInBrowser();

  if (process.argv[2]) {
    fs.mkdirSync(process.argv[2], { recursive: true });
    for (const [name, x] of Object.entries({ 'fake-insta': files, 'fake-snap': snapFiles, 'fake-tiktok': { 'user_data_tiktok.json': tiktokJson } })) fs.writeFileSync(path.join(process.argv[2], name + '.zip'), zip(x));
  }
  console.log('All checks passed');
})();
