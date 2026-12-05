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
  'Reach your trusted contacts': 'ለምታምኛቸው ሰዎች አሳውቂ',
  'Finding your location… You can already call.': 'ያለሽበትን ቦታ እየፈለግን ነው… አሁንም መደወል ትችያለሽ።',
  'Location ready': 'ቦታሽ ተገኝቷል',
  'It is added to your text.': 'በጽሑፍ መልዕክትሽ ላይ ተጨምሯል።',
  'Location permission is off. Your text will be sent without location.': 'የቦታ ፈቃድ ጠፍቷል። መልዕክትሽ ያለ ቦታ ይላካል።',
  'Could not find your location. Your text will be sent without it.': 'ቦታሽን ማግኘት አልተቻለም። መልዕክትሽ ያለ ቦታ ይላካል።',
  'Update location': 'ቦታ አድስ',
  'No trusted contacts saved. Add them on the Support tab.': 'የታመነ ሰው አልተመዘገበም። በድጋፍ ገጽ ላይ ጨምሪ።',
  'Call': 'ደውዪ',
  'Text my location': 'ቦታዬን ላኪ',
  'Text for help': 'የእርዳታ መልዕክት ላኪ',
  'Your phone opens the message. You must press send.': 'ስልክሽ መልዕክቱን ይከፍታል። ላክ የሚለውን መንካት አለብሽ።',
  'I need help. Please call me. I could not attach my location.': 'እርዳታ እፈልጋለሁ። እባክዎ ይደውሉልኝ። ቦታዬን ማያያዝ አልቻልኩም።',
  'I need help. Please call me. My location at': 'እርዳታ እፈልጋለሁ። እባክዎ ይደውሉልኝ። ያለሁበት ቦታ በ',
  'Close': 'ዝጋ',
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
