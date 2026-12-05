import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const android = await readFile(new URL('../android/app/src/main/java/com/sspace/app/MainActivity.java', import.meta.url), 'utf8');

test('SSPACE document and responsive entry point exist', () => {
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /<html lang="fr">/i);
  assert.match(html, /name="viewport"/i);
  assert.match(html, /SSPACE/);
});

test('Supabase client and authenticated session handling are wired', () => {
  assert.match(html, /createClient\s*\(/);
  assert.match(html, /auth\.onAuthStateChange\s*\(/);
  assert.match(html, /auth\.getSession\s*\(/);
  assert.match(html, /SIGNED_IN/);
  assert.match(html, /SIGNED_OUT/);
});

test('LiveKit token flow and realtime media lifecycle are present', () => {
  assert.match(html, /functions\.invoke\(['"]livekit-token['"]/);
  assert.match(html, /roomName/);
  assert.match(html, /serverUrl/);
  assert.match(html, /RoomEvent\.TrackSubscribed/);
  assert.match(html, /RoomEvent\.TrackUnsubscribed/);
  assert.match(html, /localParticipant\.setCameraEnabled/);
  assert.match(html, /localParticipant\.setMicrophoneEnabled/);
});

test('private video call flow includes ringing, answer, reject and end states', () => {
  assert.match(html, /private_video_calls/);
  assert.match(html, /status:\s*['"]ringing['"]/);
  assert.match(html, /status:\s*['"]accepted['"]/);
  assert.match(html, /status:\s*['"]rejected['"]/);
  assert.match(html, /status:\s*['"]ended['"]/);
  assert.match(html, /callee_id/);
  assert.match(html, /caller_id/);
});

test('LIVE broadcast includes host/cohost publishing and viewer tracking', () => {
  assert.match(html, /live_rooms/);
  assert.match(html, /live_cohost_invites/);
  assert.match(html, /live_cohost_requests/);
  assert.match(html, /role==='host'\|\|role==='cohost'/);
  assert.match(html, /remoteParticipants\.size/);
  assert.match(html, /ParticipantConnected/);
  assert.match(html, /ParticipantDisconnected/);
});

test('PWA service worker registration refreshes the corrected asset cache', async () => {
  assert.match(html, /serviceWorker\.register\(['"]\.\/sw\.js['"]/);
  assert.match((await readFile(new URL('../sw.js', import.meta.url), 'utf8')), /sspace-static-v5/);
});

test('no obvious privileged Supabase secret is embedded in the frontend', () => {
  assert.doesNotMatch(html, /sb_secret_[A-Za-z0-9_-]{20,}/);
  assert.doesNotMatch(html, /service_role['"]?\s*[,=:]\s*['"][A-Za-z0-9_-]{20,}/i);
});

test('login consumes the returned Supabase session and user before entering the app', () => {
  assert.match(html, /signInWithPassword\(\{email,password\}\)/);
  assert.match(html, /const session=result\?\.data\?\.session,user=result\?\.data\?\.user/);
  assert.match(html, /else\{await enterApp\(user\)\}/);
  assert.match(html, /Connexion reçue, mais aucune session ou aucun utilisateur/);
});

test('session persistence, restoration and profile startup failures are visible', () => {
  assert.match(html, /persistSession:true/);
  assert.match(html, /auth\.getSession\(\)/);
  assert.match(html, /SSPACE session restore failed:/);
  assert.match(html, /Connexion réussie, mais le profil SSPACE n’a pas pu être chargé/);
  assert.match(html, /SSPACE enterApp failed:/);
});


test('Android startup defers noncritical network work and keeps the intro non-blocking', () => {
  assert.match(html, /await loadFeed\(\);/);
  assert.match(html, /runLater\(\(\)=>loadFriendRequests\(\)/);
  assert.match(html, /void playIntroSplash\(\)/);
  assert.match(html, /feedLimit=12/);
  assert.match(html, /const next=append\?feedLimit\+24:feedLimit;/);
});


test('Android WebView lifecycle does not globally pause the floating Messenger', () => {
  assert.match(android, /webView\.onPause\(\)/);
  assert.match(android, /webView\.onResume\(\)/);
  assert.doesNotMatch(android, /WebView\.pauseTimers\(\)/);
  assert.match(android, /onRenderProcessGone/);
  assert.match(android, /filePathCallback\.onReceiveValue\(null\)/);
});


test('HD visual system preserves sharp typography, mobile rendering and reduced-motion support', () => {
  assert.match(html, /sspace-hd-visual-quality/);
  assert.match(html, /-webkit-font-smoothing:antialiased/);
  assert.match(html, /@media\(max-width:760px\)/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /:focus-visible/);
});


test('all literal UI event bindings target existing HTML controls', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
  const bindings = [...html.matchAll(/\$\(['"]([^'"]+)['"]\)\.(?:addEventListener|onclick|onsubmit)\s*(?:\(|=)/g)];
  const missing = [...new Set(bindings.map(match => match[1]).filter(id => !ids.has(id)))];
  assert.deepEqual(missing, []);
  assert.match(html, /id="liveStopCamera"/);
  assert.match(html, /id="settingsEditPrivate"/);
});

test('mobile navigation exists, is bound to real views and is visible on phones', () => {
  assert.match(html, /id="mobileNav"/);
  assert.match(html, /id="mobileNav"[\s\S]*?data-view="feed"[\s\S]*?data-view="discover"[\s\S]*?data-view="write"[\s\S]*?data-view="messages"[\s\S]*?data-view="profile"/);
  assert.match(html, /\.mobile-nav\{position:fixed[\s\S]*?display:flex!important/);
  assert.match(html, /\.mobile-nav\.hidden\{display:none!important\}/);
  assert.match(html, /finishEnterApp\(\)[\s\S]*?\$\('mobileNav'\)\.classList\.remove\('hidden'\)/);
});

test('guest landing is reachable without authentication and exposes no private actions', () => {
  assert.match(html, /id="guestExploreButton"/);
  assert.match(html, /id="guestView" class="guest-view hidden"/);
  assert.match(html, /id="guestCreateAccount"/);
  assert.match(html, /id="guestBackToAuth"/);
  assert.match(html, /guestExploreButton'\)\.onclick/);
  assert.match(html, /Mode invité en lecture de présentation seulement/);
  assert.match(html, /guestView'\)\.classList\.add\('hidden'\)/);
});

test('intro splash is single-run per tab and has one DOM instance', () => {
  assert.equal((html.match(/id="sspaceIntro"/g) || []).length, 1);
  assert.match(html, /sessionStorage\.getItem\('sspace_intro_seen'\)/);
  assert.match(html, /sessionStorage\.setItem\('sspace_intro_seen','1'\)/);
  assert.match(html, /if\(introPromise\)return introPromise;if\(introPlayed\)return/);
});

test('Messenger deep link opens the messages view only after app session startup', () => {
  assert.match(html, /get\('openMessenger'\)==='1'\?'messages':'feed'/);
  assert.match(html, /if\(!currentUser\)[\s\S]*?Connecte-toi pour accéder aux messages SSPACE/);
  assert.match(html, /id="mobileMessengerShortcut"/);
});

test('publication composer is centered and remains full-width on mobile', () => {
  assert.match(html, /id="quickComposePanel"/);
  assert.match(html, /#writeView\{width:100%;max-width:860px;margin-inline:auto\}/);
  assert.match(html, /#writeView #quickComposePanel\{width:100%;margin-inline:auto\}/);
  assert.match(html, /@media\(max-width:650px\)[\s\S]*?#appView \.layout\{padding-bottom:100px\}/);
});

test('one startup intro only; the guided tour is never forced as a second screen', () => {
  assert.equal((html.match(/id="sspaceIntro"/g) || []).length, 1);
  assert.match(html, /sessionStorage\.getItem\('sspace_intro_seen'\)/);
  assert.doesNotMatch(html, /setTimeout\(\(\)=>\{if\(currentUser\?\.id===userId\)openSspaceTour\(\)\},5200\)/);
  assert.match(html, /restartSspaceTour/);
});

test('guest login controls always return to the authentication screen', () => {
  assert.match(html, /guestBackToAuth'\)\.onclick/);
  assert.match(html, /guestCreateAccount'\)\.onclick/);
  assert.match(html, /headerAuth'\)\.onclick[\s\S]*?guestView'\)\.classList\.add\('hidden'\)/);
});

test('mobile Messenger has one navigation entry without overlapping floating shortcut', () => {
  assert.match(html, /id="mobileNav"[\s\S]*?data-view="messages"/);
  assert.match(html, /\.mobile-messenger-shortcut\{display:none!important\}/);
  assert.doesNotMatch(html, /if\(messengerEntry\)\{const tryOpen=/);
});

test('Samsung/mobile rendering limits expensive effects and supports reduced motion', () => {
  assert.match(html, /content-visibility:auto/);
  assert.match(html, /@media\(max-width:650px\) and \(prefers-reduced-motion:no-preference\)/);
  assert.match(html, /\.avatar,\.online-avatar\{animation:none!important\}/);
  assert.match(html, /prefers-reduced-motion:reduce/);
});
