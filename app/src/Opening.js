import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Animated, StyleSheet } from 'react-native';

const SLIDES = [
  ['🆘', 'Help at one touch', 'Press SOS to call your trusted contacts or send them your location. SOS is free. Help cannot be guaranteed.'],
  ['🔒', 'Your privacy matters', 'Your location is shared only when you send it to a contact.'],
  ['🤝', 'Support is free', 'Violence support and safety information never depend on payment.'],
];

export default function Opening({ onDone }) {
  const [page, setPage] = useState(-1);
  const show = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    show.setValue(0);
    Animated.timing(show, { toValue: 1, duration: 600, useNativeDriver: false }).start();
    if (page !== -1) return;
    const t = setTimeout(() => setPage(0), 2000);
    return () => clearTimeout(t);
  }, [page]);

  const move = { opacity: show, transform: [{ translateY: show.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] };

  if (page === -1) {
    return (
      <View style={s.splash}>
        <Animated.View style={[s.center, move]}>
          <View style={s.mark}><Text style={s.markText}>አ</Text></View>
          <Text style={s.name}>አለሁልሽ</Text>
          <Text style={s.tag}>I am here for you</Text>
        </Animated.View>
      </View>
    );
  }

  const [icon, title, text] = SLIDES[page];
  const last = page === SLIDES.length - 1;
  return (
    <View style={s.page}>
      <Pressable style={s.skip} onPress={onDone} accessibilityRole="button"><Text style={s.skipText}>Skip</Text></Pressable>
      <Animated.View style={[s.center, s.grow, move]}>
        <View style={s.circle}><Text style={s.icon}>{icon}</Text></View>
        <Text style={s.title}>{title}</Text>
        <Text style={s.text}>{text}</Text>
      </Animated.View>
      <View style={s.dots}>{SLIDES.map((x, i) => <View key={x[1]} style={[s.dot, i === page && s.dotOn]} />)}</View>
      <Pressable style={s.btn} onPress={() => (last ? onDone() : setPage(page + 1))} accessibilityRole="button">
        <Text style={s.btnText}>{last ? 'Get started' : 'Next'}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  splash: { flex: 1, backgroundColor: '#2A1B3D', alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  mark: { width: 112, height: 112, borderRadius: 32, backgroundColor: '#A8235A', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  markText: { color: '#FFFFFF', fontSize: 60, fontWeight: 'bold' },
  name: { color: '#FFFFFF', fontSize: 40, fontWeight: 'bold' },
  tag: { color: '#E8DCEB', fontSize: 16, marginTop: 8 },
  page: { flex: 1, backgroundColor: '#FBF8FA', padding: 24, paddingTop: 52, paddingBottom: 32, width: '100%', maxWidth: 520, alignSelf: 'center' },
  skip: { alignSelf: 'flex-end', padding: 12 },
  skipText: { color: '#6B6273', fontSize: 15 },
  circle: { width: 150, height: 150, borderRadius: 75, backgroundColor: '#FBE3EE', alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  icon: { fontSize: 64 },
  title: { color: '#2A1B3D', fontSize: 26, fontWeight: 'bold', textAlign: 'center' },
  text: { color: '#453B4F', fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 12 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#DCCFD9' },
  dotOn: { width: 24, backgroundColor: '#A8235A' },
  btn: { backgroundColor: '#A8235A', borderRadius: 14, padding: 16, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
});
