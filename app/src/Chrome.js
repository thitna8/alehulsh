import React from 'react';
import { View, Text, Pressable, Platform, StatusBar, StyleSheet } from 'react-native';
import { useLang, toggleLang } from './lang';

const TOP = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 10 : Platform.OS === 'ios' ? 52 : 16;

export function Header({ onExit }) {
  const { lang, t } = useLang();
  return (
    <View style={s.header}>
      <View style={s.brandRow}>
        <View style={s.mark}><Text style={s.markText}>አ</Text></View>
        <View style={s.flex}><Text style={s.brand}>አለሁልሽ</Text><Text style={s.tag}>{t('I am here for you')}</Text></View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Change language" onPress={toggleLang} style={s.lang}>
        <Text style={s.langText}>{lang === 'en' ? 'አማ' : 'EN'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Quick exit" onPress={onExit} style={({ pressed }) => [s.exit, pressed && s.pressed]}>
        <Text style={s.exitText}>✕ {t('Quick exit')}</Text>
      </Pressable>
    </View>
  );
}

export function TabBar({ tabs, current, onChange }) {
  return (
    <View style={s.bar}>
      {tabs.map(([key, icon, am, en]) => {
        const on = current === key;
        return (
          <Pressable key={key} style={s.tab} onPress={() => onChange(key)} accessibilityRole="tab" accessibilityLabel={en} accessibilityState={{ selected: on }}>
            <View style={[s.pill, on && s.pillOn]}><Text style={s.icon}>{icon}</Text></View>
            <Text style={[s.am, on && s.on]}>{am}</Text>
            <Text style={[s.en, on && s.on]}>{en}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: '#FFFFFF', paddingTop: TOP, paddingBottom: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: '#E4E7EC' },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#D93C41', alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#FFFFFF', fontSize: 20, fontWeight: 'bold' },
  flex: { flex: 1 },
  brand: { fontSize: 19, fontWeight: 'bold', color: '#101828' },
  tag: { fontSize: 11, color: '#667085' },
  exit: { backgroundColor: '#101828', borderRadius: 20, paddingVertical: 10, paddingHorizontal: 14 },
  lang: { borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12 },
  langText: { fontWeight: 'bold', fontSize: 13, color: '#101828' },
  exitText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 },
  pressed: { opacity: 0.7 },
  bar: { flexDirection: 'row', backgroundColor: '#FFFFFF', paddingTop: 8, paddingBottom: Platform.OS === 'ios' ? 24 : 12, paddingHorizontal: 6, borderTopWidth: 1, borderColor: '#E4E7EC' },
  tab: { flex: 1, alignItems: 'center' },
  pill: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: '#FEE4E2' },
  icon: { fontSize: 17 },
  am: { fontSize: 12, color: '#475467', marginTop: 3 },
  en: { fontSize: 10, color: '#98A2B3' },
  on: { color: '#D93C41', fontWeight: 'bold' },
});
