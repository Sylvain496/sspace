import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const android = await readFile(new URL('../android/app/src/main/java/com/sspace/app/MainActivity.java', import.meta.url), 'utf8');
const messenger = await readFile(new URL('../messenger.html', import.meta.url), 'utf8');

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

test('PWA service worker registration is present', () => {
  assert.match(html, /serviceWorker\.register\(['"]\.\/sw\.js['"]/);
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


test('Messenger ouvre les conversations dans une seule instance SSPACE', () => {
  assert.match(html, /const messengerEntry=new URLSearchParams\(location\.search\)\.get\('openMessenger'\)==='1'/);
  assert.match(html, /showView\('messages'\)/);
  assert.doesNotMatch(html, /location\.href='\.\/messenger\.html'/);
  assert.doesNotMatch(messenger, /<iframe\b/i);
  assert.match(messenger, /index\.html\?openMessenger=1/);
});


// Six-point V184.4 regression coverage: guest mode, intro, Messenger, Android and mobile UI.
test('Point 1 — the intro is guarded against duplicate playback', () => {
  assert.match(html, /if\(introPromise\)return introPromise;if\(introPlayed\)return/);
  assert.match(html, /void playIntroSplash\(\)\.catch/);
});

test('Point 2 — guest entry is public, read-only and does not create an auth session', () => {
  assert.match(html, /id="guestContinueButton"[^>]*>Continuer comme invité/);
  assert.match(html, /function enterGuestMode\(\)/);
  assert.match(html, /guestMode=true/);
  assert.match(html, /if\(guestMode&&view!=='feed'\)/);
  assert.match(html, /if\(guestMode\)return toast\('Connecte-toi pour publier du contenu\.'/);
  assert.match(html, /guest-mode #quickComposePanel/);
  assert.match(html, /guest-mode \.post-actions/);
  assert.match(html, /guest-mode \.feed-create-actions/);
  assert.match(html, /guest-mode #salonPanel|guest-mode \.online-banner/);
  assert.doesNotMatch(html, /signInAnonymously\s*\(/);
});

test('Point 3 — Messenger stays in the authenticated SSPACE instance', () => {
  assert.match(html, /const messengerEntry=new URLSearchParams\(location\.search\)\.get\('openMessenger'\)==='1'/);
  assert.match(html, /if\(typeof showView==='function'&&currentUser\)\{showView\('messages'\)/);
  assert.doesNotMatch(html, /location\.href='\.\/messenger\.html'/);
  assert.doesNotMatch(messenger, /<iframe\b/i);
});

test('Point 4 — Android WebView keeps hardware acceleration and crash recovery', () => {
  assert.match(android, /FLAG_HARDWARE_ACCELERATED/);
  assert.match(android, /onRenderProcessGone/);
  assert.match(android, /webView\.onResume\(\)/);
  assert.match(android, /webView\.onPause\(\)/);
  assert.doesNotMatch(android, /WebView\.pauseTimers\(\)/);
});

test('Point 5 — mobile navigation respects small screens and keyboard viewport', () => {
  assert.match(html, /@media\(max-width:650px\)/);
  assert.match(html, /interactive-widget=resizes-content/);
  assert.match(html, /body\.keyboard-open \.mobile-nav/);
  assert.match(html, /env\(safe-area-inset-bottom\)/);
});

test('Point 6 — the publication composer remains full-width and touch-usable on mobile', () => {
  assert.match(html, /#quickComposePanel\{width:100%;margin:0 0 14px/);
  assert.match(html, /#quickComposePanel \.compose-row\{display:flex;flex-wrap:wrap/);
  assert.match(html, /#quickComposePanel \.compose-row \.btn\{flex:1 1 110px/);
  assert.match(html, /input,textarea,select\{font-size:16px!important/);
});


test('Public feed uses explicit foreign keys for post and comment profile embeds', () => {
  assert.match(html, /profiles:profiles!posts_user_id_fkey\(/);
  assert.match(html, /profiles:profiles!comments_user_id_fkey\(/);
});


test('Public feed embeds poll options through the real Supabase tables and foreign keys', () => {
  assert.match(html, /poll_options:post_poll_options!post_poll_options_post_id_fkey\(/);
  assert.match(html, /post_poll_votes!post_poll_votes_option_post_fk\(/);
});


test('Guest feed rendering tolerates a null authenticated user', () => {
  assert.match(html, /x=>x\.user_id===currentUser\?\.id/);
  assert.match(html, /v=>v\.user_id===currentUser\?\.id/);
});


test('Guest feed selects only tables exposed to anon read policies', () => {
  assert.match(html, /const feedSelection=guestMode\?/);
  assert.match(html, /const hashtagSelection=guestMode\?/);
  assert.doesNotMatch(html, /feedSelection=guestMode\?[^;]*post_poll_options/);
});
