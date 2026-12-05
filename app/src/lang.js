import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'alehulish.lang';
// Please have a fluent Amharic speaker review these.
const AM = {
  'I am here for you': 'ከጎንሽ ነኝ',
  'Quick exit': 'በፍጥነት ውጪ',
  'EMERGENCY': 'ድንገተኛ',
  'Help starts with one tap.': 'እርዳታ በአንድ ንክኪ ይጀምራል።',
  'TAP FOR HELP': 'ለእርዳታ ንኪ',
  'Reach your trusted contacts by call, or send them your location. SOS is free.': 'ለምታምኛቸው ሰዎች ደውዪ ወይም ያለሽበትን ቦታ ላኪላቸው። SOS ነፃ ነው።',
  'BE PREPARED': 'ተዘጋጂ',
  'No trusted contacts yet': 'እስካሁን የታመነ ሰው አልተመዘገበም',
  'My trusted contacts': 'የታመኑ ሰዎቼ',
  'Open to view your contacts.': 'የተመዘገቡ ሰዎችን ለማየት ክፈቺ።',
  'Add someone you trust before you need help.': 'እርዳታ ከማስፈለጉ በፊት የምታምኚውን ሰው ጨምሪ።',
  'Safety lessons': 'የደህንነት ትምህርቶች',
  'Short guidance you can read any time.': 'በማንኛውም ጊዜ የምታነቢው አጭር መመሪያ።',
  'Understand abuse': 'ስለ ጥቃት እወቂ',
  'Private and free. Nothing here alerts anyone.': 'የግል እና ነፃ። እዚህ ምንም ነገር ለማንም መልዕክት አይልክም።',
};

let lang = 'en';
const listeners = new Set();
const set = (next) => { lang = next; listeners.forEach((f) => f()); };
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };

AsyncStorage.getItem(KEY).then((v) => { if (v === 'am') set('am'); }).catch(() => {});

export function toggleLang() {
  set(lang === 'en' ? 'am' : 'en');
  AsyncStorage.setItem(KEY, lang).catch(() => {});
}

export function useLang() {
  const current = useSyncExternalStore(subscribe, () => lang, () => lang);
  return { lang: current, t: (text) => (current === 'am' && AM[text]) || text };
}
