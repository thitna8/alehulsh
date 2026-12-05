import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'alehulish.contacts';
const MAX = 3;

export default function TrustedContacts() {
  const [list, setList] = useState(null); // null = still loading
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [removing, setRemoving] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setList(v ? JSON.parse(v) : []))
      .catch(() => setError('Could not read your saved contacts. Close the app and open it again.'));
  }, []);

  const save = async (next) => {
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
      setList(next);
      setError('');
      return true;
    } catch (e) {
      setError('Could not save. Please try again.');
      return false;
    }
  };

  const add = async () => {
    const n = name.trim();
    const p = phone.replace(/[\s-]/g, '');
    if (!n) return setError('Enter a name.');
    if (!/^\+?\d{9,15}$/.test(p)) return setError('Enter a valid phone number, for example 09 followed by 8 digits.');
    if (list.some((c) => c.phone === p)) return setError('This number is already saved.');
    if (await save([...list, { name: n, phone: p }])) {
      setName('');
      setPhone('');
    }
  };

  const remove = (p) => {
    if (removing !== p) return setRemoving(p);
    setRemoving(null);
    save(list.filter((c) => c.phone !== p));
  };

  return (
    <View style={s.card}>
      <Text style={s.title}>Trusted contacts</Text>
      <Text style={s.body}>Saved on this phone only. Anyone who can open this app can see them.</Text>
      {list === null && !error ? <Text style={s.body}>Loading…</Text> : null}
      {list && list.map((c) => (
        <View key={c.phone} style={s.row}>
          <View style={s.flex}><Text style={s.name}>{c.name}</Text><Text style={s.body}>{c.phone}</Text></View>
          <Pressable accessibilityRole="button" onPress={() => remove(c.phone)} style={s.remove}>
            <Text style={s.removeText}>{removing === c.phone ? 'Tap again to remove' : 'Remove'}</Text>
          </Pressable>
        </View>
      ))}
      {list && list.length < MAX ? (
        <View>
          <TextInput style={s.input} placeholder="Name" placeholderTextColor="#98A2B3" value={name} onChangeText={setName} maxLength={40} accessibilityLabel="Contact name" />
          <TextInput style={s.input} placeholder="Phone number" placeholderTextColor="#98A2B3" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={20} accessibilityLabel="Contact phone number" />
          <Pressable accessibilityRole="button" onPress={add} style={s.btn}><Text style={s.btnText}>Save contact</Text></Pressable>
        </View>
      ) : null}
      {list && list.length >= MAX ? <Text style={s.body}>You can save up to {MAX} contacts.</Text> : null}
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginVertical: 6, borderWidth: 1, borderColor: '#E4E7EC' },
  title: { fontSize: 16, fontWeight: 'bold', color: '#101828' },
  body: { fontSize: 14, lineHeight: 20, color: '#667085', marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: '#E4E7EC', paddingTop: 10, marginTop: 10 },
  flex: { flex: 1 },
  name: { fontSize: 15, fontWeight: 'bold', color: '#101828' },
  remove: { paddingVertical: 8, paddingHorizontal: 10 },
  removeText: { color: '#D93C41', fontWeight: 'bold' },
  input: { borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 12, padding: 14, marginTop: 10, fontSize: 15, color: '#101828' },
  btn: { backgroundColor: '#D93C41', borderRadius: 14, padding: 15, alignItems: 'center', marginTop: 10 },
  btnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 16 },
  error: { color: '#B42318', marginTop: 8 },
});
