// Realtime Database ile konuşan tek dosya. Bütün oyun rooms/main altında yaşar.
import { initializeApp } from '../vendor/firebase-app.js';
import {
  getDatabase, ref, onValue, set, update, runTransaction,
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

/** Birden çok alanı tek seferde yazar; null değeri alanı siler. */
export const updateRoom = (patch) => update(at(), patch);

export const joinRoom = (playerId, name) => update(at(`players/${playerId}`), { name });

/** Soru kilitlendiyse veritabanı kuralı reddeder ve promise hata verir. */
export const sendGuess = (questionId, playerId, value) =>
  set(at(`guesses/q_${questionId}/${playerId}`), value);

/** Kilitliyse cevabı açar; arada "geri al" yapıldıysa dokunmaz. */
export const revealIfLocked = () =>
  runTransaction(at('status'), (s) => (s === 'locked' ? 'revealed' : undefined));
