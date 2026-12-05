import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useLang } from './lang';

const KEY = 'alehulish.contacts';

function Tile({ icon, title, text, onPress, warn }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [s.tile, warn && s.warn, pressed && s.pressed]}>
      <View style={[s.iconBox, warn && s.iconWarn]}><Text style={s.icon}>{icon}</Text></View>
      <View style={s.flex}><Text style={s.title}>{title}</Text><Text style={s.text}>{text}</Text></View>
      <Text style={s.arrow}>›</Text>
    </Pressable>
  );
}

export default function HomeCards({ onContacts, onLessons, onSupport }) {
  const [contacts, setContacts] = useState(null);
  const { t } = useLang();

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setContacts(v ? JSON.parse(v) : []))
      .catch(() => setContacts(null));
  }, []);

  const none = contacts && contacts.length === 0;
  const summary = !contacts ? t('Open to view your contacts.')
    : none ? t('Add someone you trust before you need help.')
    : contacts.map((c) => c.name).join(', ');

  return (
    <View>
      <Text style={s.label}>{t('BE PREPARED')}</Text>
      <Tile icon="👥" title={t(none ? 'No trusted contacts yet' : 'My trusted contacts')} text={summary} warn={none} onPress={onContacts} />
      <Tile icon="📘" title={t('Safety lessons')} text={t('Short guidance you can read any time.')} onPress={onLessons} />
      <Tile icon="🤝" title={t('Understand abuse')} text={t('Private and free. Nothing here alerts anyone.')} onPress={onSupport} />
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 11, fontWeight: 'bold', letterSpacing: 1.4, color: '#667085', marginTop: 8, marginBottom: 8 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E4E7EC', padding: 14, marginBottom: 10 },
  warn: { backgroundColor: '#FFFAEB', borderColor: '#FEDF89' },
  pressed: { opacity: 0.7 },
  iconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FEF3F2', alignItems: 'center', justifyContent: 'center' },
  iconWarn: { backgroundColor: '#FEF0C7' },
  icon: { fontSize: 20 },
  flex: { flex: 1 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#101828' },
  text: { fontSize: 13, lineHeight: 18, color: '#667085', marginTop: 2 },
  arrow: { fontSize: 24, color: '#98A2B3' },
});
