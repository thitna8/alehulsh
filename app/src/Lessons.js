import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';

const ICONS = ['👀', '🚪', '📣', '📞', '💗'];

export default function Lessons({ items, onSos }) {
  const [open, setOpen] = useState(0);
  return (
    <View>
      <View style={s.hero}>
        <Text style={s.heroLabel}>SAFETY LESSONS</Text>
        <Text style={s.heroTitle}>Learn before you need it</Text>
        <Text style={s.heroText}>{items.length} short lessons. No lesson can guarantee safety.</Text>
      </View>
      {items.map(([title, text], i) => {
        const on = open === i;
        return (
          <Pressable key={title} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : i)} style={[s.card, on && s.cardOn]}>
            <View style={s.row}>
              <View style={[s.iconBox, on && s.iconOn]}><Text style={s.icon}>{ICONS[i % ICONS.length]}</Text></View>
              <View style={s.flex}><Text style={s.number}>LESSON {i + 1}</Text><Text style={s.title}>{title}</Text></View>
              <Text style={s.toggle}>{on ? '−' : '+'}</Text>
            </View>
            {on ? <Text style={s.text}>{text}</Text> : null}
          </Pressable>
        );
      })}
      <Pressable accessibilityRole="button" onPress={onSos} style={({ pressed }) => [s.sos, pressed && s.pressed]}>
        <Text style={s.sosText}>In danger now? Go to SOS</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: '#101828', borderRadius: 20, padding: 20, marginBottom: 14 },
  heroLabel: { color: '#FDA29B', fontSize: 11, fontWeight: 'bold', letterSpacing: 1.4 },
  heroTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: 'bold', marginTop: 6 },
  heroText: { color: '#D0D5DD', fontSize: 14, marginTop: 6 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E4E7EC', padding: 14, marginBottom: 10 },
  cardOn: { borderColor: '#D93C41' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#F2F4F7', alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: '#FEF3F2' },
  icon: { fontSize: 20 },
  flex: { flex: 1 },
  number: { fontSize: 10, fontWeight: 'bold', letterSpacing: 1.2, color: '#98A2B3' },
  title: { fontSize: 15, fontWeight: 'bold', color: '#101828', marginTop: 2 },
  toggle: { fontSize: 22, color: '#D93C41' },
  text: { fontSize: 15, lineHeight: 23, color: '#475467', marginTop: 12 },
  sos: { backgroundColor: '#D93C41', borderRadius: 16, padding: 17, alignItems: 'center', marginTop: 8 },
  sosText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  pressed: { opacity: 0.7 },
});
