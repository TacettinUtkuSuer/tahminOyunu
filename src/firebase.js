// Realtime Database ile konuşan tek dosya. Bütün oyun rooms/main altında yaşar.
import { initializeApp } from '../vendor/firebase-app.js';
import {
  getDatabase, ref, onValue, set, update, runTransaction, serverTimestamp,
} from '../vendor/firebase-database.js';
import { firebaseConfig } from './firebaseConfig.js';

const ROOM = 'rooms/main';

export const configured = Boolean(firebaseConfig.databaseURL);

const db = configured ? getDatabase(initializeApp(firebaseConfig)) : null;
const at = (path = '') => ref(db, path ? `${ROOM}/${path}` : ROOM);

/** Oda her değiştiğinde çağrılır; boş oda lobi sayılır. */
export const watchRoom = (onRoom, onError) =>
  onValue(at(), (snap) => onRoom({ status: 'lobby', ...snap.val() }), onError);

export const watchConnection = (cb) => onValue(ref(db, '.info/connected'), (s) => cb(s.val() === true));

// Telefonların saati farklı olabilir; geri sayım sunucu saatine göre yapılır.
let clockOffset = 0;
if (configured) onValue(ref(db, '.info/serverTimeOffset'), (s) => { clockOffset = s.val() ?? 0; });

/** Aktif sorunun bitmesine kalan milisaniye; süresizse Infinity. */
export const timeLeft = (room) =>
  (room.limit ? room.startedAt + room.limit * 1000 - (Date.now() + clockOffset) : Infinity);

export { serverTimestamp };

/** Birden çok alanı tek seferde yazar; null değeri alanı siler. */
export const updateRoom = (patch) => update(at(), patch);

export const joinRoom = (playerId, name) => update(at(`players/${playerId}`), { name });

/** Gönderim anını sunucu yazar. Soru kilitlendiyse ya da süre dolduysa veritabanı kuralı reddeder ve promise hata verir. */
export const sendGuess = (questionId, playerId, value) =>
  set(at(`guesses/q_${questionId}/${playerId}`), { value, at: serverTimestamp() });

/** Durum hâlâ beklenense değiştirir; arada başka bir tuşa basıldıysa dokunmaz. */
export const moveStatus = (from, to) =>
  runTransaction(at('status'), (s) => (s === from ? to : undefined));
