import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, Animated, StyleSheet } from 'react-native';
import { useLang } from './lang';

function Pulse({ onPress }) {
  const { t } = useLang();
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(wave, { toValue: 1, duration: 2200, useNativeDriver: false }));
    loop.start();
    return () => loop.stop();
  }, []);
  const ring = {
    opacity: wave.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
    transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }],
  };
  return (
    <View style={s.pulseBox}>
      <Animated.View style={[s.wave, ring]} />
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="SOS" style={({ pressed }) => [s.sos, pressed && s.pressed]}>
        <Text style={s.sosText}>SOS</Text>
        <Text style={s.sosSub}>{t('TAP FOR HELP')}</Text>
      </Pressable>
    </View>
  );
}

const Btn = ({ title, onPress, kind }) => (
  <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.btn, kind === 'dark' && s.btnDark, kind === 'red' && s.btnRed, pressed && s.pressed]}>
    <Text style={[s.btnText, kind && s.btnTextLight]}>{title}</Text>
  </Pressable>
);
const Label = ({ children, color }) => <Text style={[s.label, color && { color }]}>{children}</Text>;
const Stat = ({ label, value }) => (<View style={s.stat}><Label>{label}</Label><Text style={s.statValue}>{value}</Text></View>);

function Map() {
  return (
    <View style={s.map} accessibilityLabel="Illustration of a map, not a real location">
      {[0, 1, 2, 3, 4, 5].map((i) => <View key={i} style={[s.block, { left: 8 + (i % 3) * 33 + '%', top: i < 3 ? 14 : 96 }]} />)}
      <View style={s.pin}><View style={s.pinDot} /></View>
      <Text style={s.mapNote}>ILLUSTRATION · sample location</Text>
    </View>
  );
}

export default function SosScreen({ req, helpers, funded, contactOn, callNote, onSos, onCancel, onClose, onCall }) {
  const { t } = useLang();
  const call = (
    <View>
      <Btn title="📞 Call for help" kind="red" onPress={onCall} />
      {callNote && <View style={s.warn}><Text style={s.body}>No verified emergency number has been added to this demo yet. If you can, contact someone you trust now.</Text></View>}
    </View>
  );

  if (req.state === 'searching') {
    return (
      <View>
        <View style={s.panel}>
          <Label color="#B54708">● SEARCH IN PROGRESS</Label>
          <View style={s.count}><Text style={s.countNum}>{60 - req.total}</Text><Text style={s.small}>seconds left</Text></View>
          <View style={s.track}><View style={[s.fill, { width: ((60 - req.total) / 60) * 100 + '%' }]} /></View>
          <Text style={s.title}>Asking nearby assistance workers…</Text>
          {helpers.slice(0, req.helper + 1).map(([name, away], i) => (
            <View key={name} style={s.row}>
              <View style={s.avatar}><Text style={s.avatarText}>{name.slice(-1)}</Text></View>
              <View style={s.flex}><Text style={s.bold}>{name}</Text><Text style={s.small}>{away} away</Text></View>
              <Text style={[s.chip, i === req.helper && s.chipOn]}>{i === req.helper ? 'Ringing ' + req.left + 's' : 'No acceptance'}</Text>
            </View>
          ))}
          <Text style={s.small}>Your exact location is hidden until a worker accepts.</Text>
          <Btn title="✕ Cancel alert" onPress={onCancel} />
        </View>
        {call}
      </View>
    );
  }

  if (req.state === 'accepted') {
    const [name, away] = helpers[req.helper];
    return (
      <View>
        <View style={s.good}><Text style={s.goodTitle}>✓ {name} accepted your request</Text><Text style={s.goodText}>Sharing exact location (simulated). Arrival cannot be guaranteed.</Text></View>
        <View style={s.panel}>
          <Label>YOUR ASSISTANCE WORKER</Label>
          <View style={s.row}>
            <View style={[s.avatar, s.avatarGreen]}><Text style={s.avatarText}>{name.slice(-1)}</Text></View>
            <View style={s.flex}><Text style={s.bold}>{name}</Text><Text style={s.small}>Demo assistance worker</Text></View>
          </View>
          <View style={s.stats}><Stat label="DISTANCE (SAMPLE)" value={away} /><Stat label="PAYMENT (DEMO)" value={funded ? 'Reserved' : 'Not reserved'} /></View>
          <Text style={s.body}>You pay nothing during an emergency. Stay where you are only if it is safe.</Text>
        </View>
        <Map />
        {call}
        <Btn title="End request" kind="dark" onPress={onClose} />
      </View>
    );
  }

  if (req.state === 'none') {
    return (
      <View>
        <View style={s.amber}>
          <Text style={s.big}>⚠️</Text>
          <Text style={s.title}>No assistance worker accepted</Text>
          <Text style={[s.body, s.centerText]}>Do not wait. Call for help or contact someone you trust.</Text>
          {contactOn && <Text style={[s.small, s.centerText]}>Simulation: calling your approved contact…</Text>}
        </View>
        {call}
        <Btn title="Search again" kind="dark" onPress={onSos} />
        <Btn title="Close" onPress={onClose} />
      </View>
    );
  }

  return (
    <View>
      <View style={[s.panel, s.centered]}>
        <Label>{t('EMERGENCY')}</Label>
        <Text style={s.hero}>{t('Help starts with one tap.')}</Text>
        <Pulse onPress={onSos} />
        <Text style={[s.body, s.centerText]}>{t('Reach your trusted contacts by call, or send them your location. SOS is free.')}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E4E7EC', padding: 18, marginBottom: 12, gap: 10 },
  centered: { alignItems: 'center' },
  label: { fontSize: 11, fontWeight: 'bold', letterSpacing: 1.4, color: '#667085' },
  hero: { fontSize: 26, fontWeight: 'bold', color: '#101828', textAlign: 'center' },
  title: { fontSize: 20, fontWeight: 'bold', color: '#101828', textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: '#475467' },
  small: { fontSize: 13, color: '#667085' },
  bold: { fontSize: 15, fontWeight: 'bold', color: '#101828' },
  centerText: { textAlign: 'center' },
  flex: { flex: 1 },
  pulseBox: { width: 250, height: 250, alignItems: 'center', justifyContent: 'center' },
  wave: { position: 'absolute', width: 170, height: 170, borderRadius: 85, backgroundColor: '#E5484D' },
  sos: { width: 184, height: 184, borderRadius: 92, backgroundColor: '#E5484D', alignItems: 'center', justifyContent: 'center', elevation: 8 },
  sosText: { color: '#FFFFFF', fontSize: 46, fontWeight: 'bold' },
  sosSub: { color: '#FFFFFF', fontSize: 11, letterSpacing: 1 },
  pressed: { opacity: 0.75 },
  btn: { borderRadius: 12, borderWidth: 1, borderColor: '#D0D5DD', backgroundColor: '#FFFFFF', padding: 15, alignItems: 'center', marginVertical: 5 },
  btnDark: { backgroundColor: '#101828', borderColor: '#101828' },
  btnRed: { backgroundColor: '#B42318', borderColor: '#B42318' },
  btnText: { fontSize: 15, fontWeight: 'bold', color: '#101828' },
  btnTextLight: { color: '#FFFFFF' },
  count: { alignSelf: 'center', width: 140, height: 140, borderRadius: 70, borderWidth: 8, borderColor: '#E5484D', alignItems: 'center', justifyContent: 'center' },
  countNum: { fontSize: 42, fontWeight: 'bold', color: '#101828' },
  track: { height: 6, borderRadius: 3, backgroundColor: '#E4E7EC', overflow: 'hidden' },
  fill: { height: 6, backgroundColor: '#F79009' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#E4E7EC', borderRadius: 14, padding: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#101828', alignItems: 'center', justifyContent: 'center' },
  avatarGreen: { backgroundColor: '#0E9384' },
  avatarText: { color: '#FFFFFF', fontWeight: 'bold' },
  chip: { fontSize: 12, fontWeight: 'bold', color: '#667085', backgroundColor: '#F2F4F7', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden' },
  chipOn: { color: '#B54708', backgroundColor: '#FFFAEB' },
  stats: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  stat: { flex: 1, borderWidth: 1, borderColor: '#E4E7EC', borderRadius: 12, padding: 12, backgroundColor: '#FAFBFC' },
  statValue: { fontSize: 17, fontWeight: 'bold', color: '#101828', marginTop: 4 },
  good: { backgroundColor: '#ECFDF3', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#A6E9C5' },
  goodTitle: { fontSize: 17, fontWeight: 'bold', color: '#054F45' },
  goodText: { fontSize: 13, color: '#027A48', marginTop: 4 },
  amber: { backgroundColor: '#FFFAEB', borderRadius: 20, padding: 22, marginBottom: 12, borderWidth: 1, borderColor: '#FEDF89', alignItems: 'center', gap: 8 },
  warn: { backgroundColor: '#FFFAEB', borderRadius: 12, padding: 12 },
  big: { fontSize: 36 },
  map: { height: 180, borderRadius: 20, backgroundColor: '#E6EBF1', overflow: 'hidden', marginBottom: 12 },
  block: { position: 'absolute', width: '26%', height: 56, borderRadius: 8, backgroundColor: '#FFFFFF' },
  pin: { position: 'absolute', alignSelf: 'center', top: 62, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(229,72,77,0.25)', alignItems: 'center', justifyContent: 'center' },
  pinDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#E5484D', borderWidth: 3, borderColor: '#FFFFFF' },
  mapNote: { position: 'absolute', bottom: 8, alignSelf: 'center', fontSize: 10, fontWeight: 'bold', color: '#475467', backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
});
