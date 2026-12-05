import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'alehulish.contacts';
const SOON = [['🙋', 'Assistance workers'], ['🪪', 'Identity verification'], ['💳', 'Registration and payments'], ['🧾', 'Fee waivers']];

function Action({ icon, title, text, onPress, danger }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [s.card, s.row, pressed && s.pressed]}>
      <View style={s.iconBox}><Text style={s.icon}>{icon}</Text></View>
      <View style={s.flex}><Text style={[s.title, danger && s.danger]}>{title}</Text><Text style={s.small}>{text}</Text></View>
      <Text style={s.arrow}>›</Text>
    </Pressable>
  );
}

export default function Account({ onContacts, onConsent }) {
  const [step, setStep] = useState('idle'); // idle, confirm, done, failed

  const erase = () => {
    if (step !== 'confirm') return setStep('confirm');
    AsyncStorage.removeItem(KEY).then(() => setStep('done')).catch(() => setStep('failed'));
  };
  const eraseText = {
    idle: 'Removes the trusted contacts saved on this phone.',
    confirm: 'Tap again to delete. This cannot be undone.',
    done: 'Your saved contacts were deleted.',
    failed: 'Could not delete. Please try again.',
  }[step];

  return (
    <View>
      <View style={s.hero}>
        <Text style={s.heroLabel}>MY ACCOUNT</Text>
        <Text style={s.heroTitle}>Emergencies are free</Text>
        <Text style={s.heroText}>SOS, calling your contacts and violence support need no payment.</Text>
      </View>
      <Text style={s.label}>PRIVACY AND SAFETY</Text>
      <Action icon="👥" title="Manage trusted contacts" text="Add or remove the people you trust." onPress={onContacts} />
      <Action icon="📄" title="Review consent" text="Read again how your location is used." onPress={onConsent} />
      <Action icon="🗑️" title="Delete saved contacts" text={eraseText} onPress={erase} danger />
      <Text style={s.label}>NOT AVAILABLE YET</Text>
      <View style={s.card}>
        {SOON.map(([icon, title]) => (
          <View key={title} style={[s.row, s.line]}><Text style={s.icon}>{icon}</Text><Text style={[s.small, s.flex]}>{title}</Text><Text style={s.chip}>Later</Text></View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: '#101828', borderRadius: 20, padding: 20 },
  heroLabel: { color: '#FDA29B', fontSize: 11, fontWeight: 'bold', letterSpacing: 1.4 },
  heroTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: 'bold', marginTop: 6 },
  heroText: { color: '#D0D5DD', fontSize: 14, lineHeight: 20, marginTop: 6 },
  label: { fontSize: 11, fontWeight: 'bold', letterSpacing: 1.4, color: '#667085', marginTop: 18, marginBottom: 8 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E4E7EC', padding: 14, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { paddingVertical: 8 },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FEF3F2', alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 20 },
  flex: { flex: 1 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#101828' },
  danger: { color: '#B42318' },
  small: { fontSize: 13, lineHeight: 18, color: '#667085', marginTop: 2 },
  arrow: { fontSize: 24, color: '#98A2B3' },
  chip: { fontSize: 11, fontWeight: 'bold', color: '#667085', backgroundColor: '#F2F4F7', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  pressed: { opacity: 0.7 },
});
