import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import TrustedContacts from './TrustedContacts';

const ICONS = ['✋', '🚫', '💬', '💰', '📱'];
const SOON = [
  ['⚖️', 'Legal information', 'Not available yet. It will be added after legal review.'],
  ['🏥', 'Service directory', 'Not available yet. Organisations and phone numbers are being verified.'],
];

export default function Support({ items, onSos }) {
  const [open, setOpen] = useState(null);
  return (
    <View>
      <View style={s.hero}>
        <Text style={s.heroLabel}>PRIVATE SUPPORT</Text>
        <Text style={s.heroTitle}>Abuse is not your fault</Text>
        <Text style={s.heroText}>Free. Reading this page does not alert anyone.</Text>
      </View>
      <TrustedContacts />
      <Text style={s.label}>UNDERSTAND ABUSE</Text>
      {items.map(([title, text], i) => {
        const on = open === i;
        return (
          <Pressable key={title} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : i)} style={[s.card, on && s.cardOn]}>
            <View style={s.row}>
              <View style={s.iconBox}><Text style={s.icon}>{ICONS[i % ICONS.length]}</Text></View>
              <Text style={[s.title, s.flex]}>{title}</Text>
              <Text style={s.toggle}>{on ? '−' : '+'}</Text>
            </View>
            {on ? <Text style={s.text}>{text}</Text> : null}
          </Pressable>
        );
      })}
      <Text style={s.label}>COMING LATER</Text>
      {SOON.map(([icon, title, text]) => (
        <View key={title} style={[s.card, s.soon]}>
          <View style={s.row}>
            <View style={s.iconBox}><Text style={s.icon}>{icon}</Text></View>
            <View style={s.flex}><Text style={s.title}>{title}</Text><Text style={s.small}>{text}</Text></View>
          </View>
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={onSos} style={({ pressed }) => [s.sos, pressed && s.pressed]}>
        <Text style={s.sosText}>In danger now? Go to SOS</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: '#101828', borderRadius: 20, padding: 20, marginBottom: 10 },
  heroLabel: { color: '#FDA29B', fontSize: 11, fontWeight: 'bold', letterSpacing: 1.4 },
  heroTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: 'bold', marginTop: 6 },
  heroText: { color: '#D0D5DD', fontSize: 14, marginTop: 6 },
  label: { fontSize: 11, fontWeight: 'bold', letterSpacing: 1.4, color: '#667085', marginTop: 14, marginBottom: 8 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E4E7EC', padding: 14, marginBottom: 10 },
  cardOn: { borderColor: '#D93C41' },
  soon: { backgroundColor: '#F9FAFB' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FEF3F2', alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 20 },
  flex: { flex: 1 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#101828' },
  toggle: { fontSize: 22, color: '#D93C41' },
  text: { fontSize: 15, lineHeight: 23, color: '#475467', marginTop: 12 },
  small: { fontSize: 13, lineHeight: 18, color: '#667085', marginTop: 2 },
  sos: { backgroundColor: '#D93C41', borderRadius: 16, padding: 17, alignItems: 'center', marginTop: 8 },
  sosText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  pressed: { opacity: 0.7 },
});
