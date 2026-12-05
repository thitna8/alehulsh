import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';

const POINTS = [
  ['📍', 'Your location', 'When you press SOS, the app finds your location. It is shared only if you send it to a contact.'],
  ['👥', 'Your contacts', 'The trusted contacts you add are saved on this phone.'],
  ['⚠️', 'Please know', 'Safety cannot be guaranteed. Assistance workers are not available yet.'],
];

export default function Consent({ onAgree, onSupportOnly }) {
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <View style={s.mark}><Text style={s.markText}>አ</Text></View>
      <Text style={s.logo}>አለሁልሽ</Text>
      <Text style={s.tag}>I am here for you</Text>
      <Text style={s.heading}>Before you start</Text>
      {POINTS.map(([icon, title, text]) => (
        <View key={title} style={s.point}>
          <View style={s.iconBox}><Text style={s.icon}>{icon}</Text></View>
          <View style={s.flex}><Text style={s.title}>{title}</Text><Text style={s.text}>{text}</Text></View>
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={onAgree} style={({ pressed }) => [s.primary, pressed && s.pressed]}>
        <Text style={s.primaryText}>I understand and agree</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onSupportOnly} style={({ pressed }) => [s.secondary, pressed && s.pressed]}>
        <Text style={s.secondaryText}>Free support only</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7FA' },
  content: { padding: 24, paddingTop: 56, paddingBottom: 32, width: '100%', maxWidth: 560, alignSelf: 'center' },
  mark: { alignSelf: 'center', width: 76, height: 76, borderRadius: 24, backgroundColor: '#D93C41', alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#FFFFFF', fontSize: 36, fontWeight: 'bold' },
  logo: { fontSize: 32, fontWeight: 'bold', color: '#101828', textAlign: 'center', marginTop: 14 },
  tag: { textAlign: 'center', color: '#667085', fontSize: 15, marginTop: 4 },
  heading: { fontSize: 18, fontWeight: 'bold', color: '#101828', marginTop: 28, marginBottom: 12 },
  point: { flexDirection: 'row', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E4E7EC', padding: 14, marginBottom: 10 },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FEF3F2', alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 20 },
  flex: { flex: 1 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#101828' },
  text: { fontSize: 14, lineHeight: 20, color: '#475467', marginTop: 2 },
  primary: { backgroundColor: '#D93C41', borderRadius: 16, padding: 17, alignItems: 'center', marginTop: 14 },
  primaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  secondary: { borderRadius: 16, borderWidth: 1, borderColor: '#D0D5DD', backgroundColor: '#FFFFFF', padding: 16, alignItems: 'center', marginTop: 10 },
  secondaryText: { color: '#101828', fontSize: 15, fontWeight: 'bold' },
  pressed: { opacity: 0.7 },
});
