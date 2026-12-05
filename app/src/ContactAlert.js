import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Linking, Platform, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useLang } from './lang';

const KEY = 'alehulish.contacts';
const WAIT_MS = 15000;

async function findPosition() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new Error('denied');
  let timer;
  try {
    return await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), WAIT_MS); }),
    ]);
  } catch (e) {
    const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 }).catch(() => null);
    if (last) return last;
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function ContactAlert() {
  const { t } = useLang();
  const [contacts, setContacts] = useState(null);
  const [pos, setPos] = useState(null);
  const [state, setState] = useState('finding'); // finding, found, denied, failed
  const [error, setError] = useState('');

  const locate = () => {
    setState('finding');
    findPosition()
      .then((p) => { setPos(p); setState('found'); })
      .catch((e) => setState(e.message === 'denied' ? 'denied' : 'failed'));
  };

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setContacts(v ? JSON.parse(v) : []))
      .catch(() => { setContacts([]); setError('Could not read your saved contacts.'); });
    locate();
  }, []);

  const message = () => {
    if (!pos) return t('I need help. Please call me. I could not attach my location.');
    const { latitude, longitude, accuracy } = pos.coords;
    const near = accuracy ? ', within about ' + Math.round(accuracy) + ' m' : '';
    return t('I need help. Please call me. My location at') + ' ' + clock(pos.timestamp) + near +
      ': https://maps.google.com/?q=' + latitude.toFixed(6) + ',' + longitude.toFixed(6);
  };

  const open = (url) => Linking.openURL(url).then(() => setError('')).catch(() => setError('This device could not open that. Dial or text the number yourself.'));
  const text = (phone) => open('sms:' + phone + (Platform.OS === 'ios' ? '&' : '?') + 'body=' + encodeURIComponent(message()));

  const status = {
    finding: t('Finding your location… You can already call.'),
    found: pos ? t('Location ready') + ' (' + clock(pos.timestamp) + '). ' + t('It is added to your text.') : '',
    denied: t('Location permission is off. Your text will be sent without location.'),
    failed: t('Could not find your location. Your text will be sent without it.'),
  }[state];

  return (
    <View style={s.card}>
      <Text style={s.title}>{t('Reach your trusted contacts')}</Text>
      <Text style={s.body}>{status}</Text>
      {state !== 'finding' ? (
        <Pressable accessibilityRole="button" onPress={locate}><Text style={s.link}>{t('Update location')}</Text></Pressable>
      ) : null}
      {contacts && contacts.length === 0 ? <Text style={s.body}>{t('No trusted contacts saved. Add them on the Support tab.')}</Text> : null}
      {contacts && contacts.map((c) => (
        <View key={c.phone} style={s.contact}>
          <Text style={s.name}>{c.name}</Text>
          <View style={s.row}>
            <Pressable accessibilityRole="button" accessibilityLabel={'Call ' + c.name} onPress={() => open('tel:' + c.phone)} style={[s.btn, s.call]}>
              <Text style={s.btnText}>{t('Call')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={'Text ' + c.name} onPress={() => text(c.phone)} style={s.btn}>
              <Text style={s.btnText}>{t(pos ? 'Text my location' : 'Text for help')}</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {contacts && contacts.length > 0 ? <Text style={s.small}>{t('Your phone opens the message. You must press send.')}</Text> : null}
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 2, borderColor: '#D93C41' },
  title: { fontSize: 17, fontWeight: 'bold', color: '#101828' },
  body: { fontSize: 14, lineHeight: 20, color: '#667085', marginTop: 4 },
  link: { color: '#D93C41', fontWeight: 'bold', paddingVertical: 8 },
  contact: { borderTopWidth: 1, borderColor: '#E4E7EC', paddingTop: 10, marginTop: 10 },
  name: { fontSize: 15, fontWeight: 'bold', color: '#101828', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, backgroundColor: '#D93C41', borderRadius: 12, padding: 14, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontWeight: 'bold' },
  call: { backgroundColor: '#101828' },
  small: { fontSize: 12, color: '#667085', marginTop: 10 },
  error: { color: '#B42318', marginTop: 8 },
});
