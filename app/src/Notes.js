import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Platform, StatusBar, StyleSheet } from 'react-native';

const TOP = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 16 : Platform.OS === 'ios' ? 60 : 24;
const SAMPLE = [
  ['Shopping list', 'Onions, tomatoes, oil, soap'],
  ['To do', 'Charge phone. Wash clothes. Call about the water bill.'],
  ['Recipe idea', 'Lentils with garlic and ginger'],
];

export default function Notes({ onReturn }) {
  const [notes, setNotes] = useState(SAMPLE);
  const [draft, setDraft] = useState('');
  const add = () => {
    if (!draft.trim()) return;
    setNotes([['Note', draft.trim()], ...notes]);
    setDraft('');
  };
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Pressable onLongPress={onReturn} delayLongPress={800} accessibilityLabel="Notes">
        <Text style={s.heading}>Notes</Text>
      </Pressable>
      <View style={s.row}>
        <TextInput style={s.input} placeholder="Write a note" placeholderTextColor="#999999" value={draft} onChangeText={setDraft} onSubmitEditing={add} />
        <Pressable accessibilityRole="button" onPress={add} style={s.add}><Text style={s.addText}>Add</Text></Pressable>
      </View>
      {notes.map(([title, text], i) => (
        <View key={notes.length - i} style={s.note}>
          <Text style={s.title}>{title}</Text>
          <Text style={s.text}>{text}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAFAF7' },
  content: { padding: 20, paddingTop: TOP, width: '100%', maxWidth: 560, alignSelf: 'center' },
  heading: { fontSize: 32, fontWeight: 'bold', color: '#222222', marginBottom: 16 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  input: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3E3DD', borderRadius: 12, padding: 13, fontSize: 15, color: '#222222' },
  add: { backgroundColor: '#F2C94C', borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
  addText: { fontWeight: 'bold', color: '#222222' },
  note: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#ECECE6', padding: 15, marginBottom: 10 },
  title: { fontSize: 16, fontWeight: 'bold', color: '#222222' },
  text: { fontSize: 14, lineHeight: 20, color: '#666666', marginTop: 4 },
});
