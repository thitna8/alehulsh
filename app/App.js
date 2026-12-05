import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, Switch, StyleSheet } from 'react-native';
import Opening from './src/Opening';
import SosScreen from './src/SosScreen';
import TrustedContacts from './src/TrustedContacts';
import ContactAlert from './src/ContactAlert';
import HomeCards from './src/HomeCards';
import { ensureUser } from './src/firebase';

const C = { plum: '#101828', rose: '#D93C41', pink: '#FEF3F2', bg: '#F5F7FA', red: '#E5484D', grey: '#667085', white: '#FFFFFF', green: '#027A48' };
const HELPERS = [['Test worker A', 'about 200 m'], ['Test worker B', 'about 450 m'], ['Test worker C', 'about 900 m']];
const TABS = [['sos', '🆘', 'ድንገተኛ', 'Emergency'], ['support', '🤝', 'ድጋፍ', 'Support'], ['learn', '📘', 'ትምህርት', 'Lessons'], ['account', '👤', 'መለያ', 'Account']];
const ABUSE = [
  ['Physical violence', 'Hitting, pushing, choking or any other physical harm.'],
  ['Sexual violence', 'Any sexual act or pressure without your consent.'],
  ['Emotional abuse', 'Threats, insults, intimidation, isolation or constant monitoring.'],
  ['Economic abuse', 'Controlling your money, or stopping you from working or studying.'],
  ['Technology abuse', 'Spying on your phone, tracking you or sharing private images.'],
];
const LESSONS = [
  ['Spot warning signs', 'Monitoring, threats, isolation and control of money can be signs of abuse. Take your concern seriously.'],
  ['Keep distance, find exits', 'Notice ways out. Move toward other people or a safer place if you can do so safely.'],
  ['Use your voice', 'If it is safe, speak loudly and clearly, and ask a specific person for help.'],
  ['Get help', 'Contact emergency services or someone you trust. Your safety matters more than belongings.'],
  ['After an incident', 'Get to safety. Seek medical care and support. You decide about reporting.'],
];
const IDLE = { state: 'idle', helper: 0, left: 10, total: 0 };

const Button = ({ title, onPress, kind = 'primary' }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.btn, s[kind], pressed && s.pressed]}>
    <Text style={[s.btnText, kind !== 'primary' && s.btnTextAlt]}>{title}</Text>
  </Pressable>
);
const Card = ({ title, children, tint }) => (
  <View style={[s.card, tint && s.tint]}>
    {title ? <Text style={s.cardTitle}>{title}</Text> : null}
    {typeof children === 'string' ? <Text style={s.body}>{children}</Text> : children}
  </View>
);
const Heading = ({ title, sub }) => (<View style={s.heading}><Text style={s.h1}>{title}</Text><Text style={s.sub}>{sub}</Text></View>);

function List({ items }) {
  const [open, setOpen] = useState(null);
  return items.map(([title, text], i) => (
    <Pressable key={title} style={s.card} onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button">
      <View style={s.between}><Text style={s.cardTitle}>{title}</Text><Text style={s.chev}>{open === i ? '−' : '+'}</Text></View>
      {open === i && <Text style={s.body}>{text}</Text>}
    </Pressable>
  ));
}

export default function App() {
  const [tab, setTab] = useState('sos');
  const [access, setAccess] = useState('none'); // none, support, full
  const [hidden, setHidden] = useState(false);
  const [available, setAvailable] = useState(true);
  const [contactOn, setContactOn] = useState(false);
  const [callNote, setCallNote] = useState(false);
  const [req, setReq] = useState(IDLE);
  const [funded, setFunded] = useState(true);
  const [intro, setIntro] = useState(true);

  const advance = (r) => (r.state !== 'searching' ? r : r.helper + 1 >= HELPERS.length ? { ...r, state: 'none' } : { ...r, helper: r.helper + 1, left: 10 });
  useEffect(() => {
    if (req.state !== 'searching') return;
    const t = setTimeout(() => setReq((r) => {
      if (r.state !== 'searching') return r;
      const n = { ...r, left: r.left - 1, total: r.total + 1 };
      if (n.total >= 60) return { ...n, state: 'none' };
      return n.left <= 0 ? advance(n) : n;
    }), 1000);
    return () => clearTimeout(t);
  }, [req]);

  useEffect(() => {
    if (access !== 'full') return;
    ensureUser()
      .then((u) => console.log('Signed in:', u.uid))
      .catch((e) => console.log('Sign-in failed:', e.code || e.message));
  }, [access]);

  if (intro) return <Opening onDone={() => setIntro(false)} />;

  if (hidden) {
    return (
      <Pressable style={s.notes} onLongPress={() => setHidden(false)}>
        <Text style={s.notesTitle}>Notes</Text><Text style={s.body}>No notes yet.</Text>
      </Pressable>
    );
  }

  if (access === 'none') {
    return (
      <ScrollView style={s.welcome} contentContainerStyle={s.welcomeIn}>
        <Text style={s.logo}>አለሁልሽ</Text>
        <Text style={s.tag}>I am here for you</Text>
        <Card title="Your location">When you press SOS, the app finds your location. It is shared only if you send it to a contact.</Card>
        <Card title="Please know">Safety cannot be guaranteed. Assistance workers are not available yet.</Card>
        <Button title="I understand and agree" onPress={() => { setTab('sos'); setAccess('full'); }} />
        <Button title="Free support only" kind="light" onPress={() => { setTab('support'); setAccess('support'); }} />
      </ScrollView>
    );
  }

  const searching = req.state === 'searching';
  const accepted = req.state === 'accepted';
  const name = HELPERS[req.helper][0];
  const status = {
    idle: ['Ready', 'Press SOS to ask a nearby helper.'],
    searching: ['Searching… ' + req.left + 's', 'Asking ' + name + ', ' + HELPERS[req.helper][1] + ' away.'],
    accepted: [name + ' accepted', 'Your exact location is now shared (simulated).'],
    none: ['No helper found', 'Call for help now.'],
    cancelled: ['Cancelled', 'Location sharing has stopped.'],
  }[req.state];
  const sos = () => {
    if (access !== 'full') return setAccess('none');
    if (!searching && !accepted) setReq({ ...IDLE, state: 'searching' });
  };

  return (
    <View style={s.app}>
      <View style={s.header}>
        <Text style={s.brand}>አለሁልሽ</Text>
        <Pressable style={s.exit} onPress={() => { setHidden(true); setTab('sos'); }}><Text style={s.exitText}>✕ Quick exit</Text></Pressable>
      </View>
      <ScrollView key={tab} contentContainerStyle={s.content}>
        {tab === 'sos' && (<View>
          {req.state !== 'idle' && <ContactAlert />}
          {req.state === 'idle' ? <SosScreen req={req} onSos={sos} /> : <Button title="Close" kind="outline" onPress={() => setReq(IDLE)} />}
          {req.state === 'idle' && <HomeCards onContacts={() => setTab('support')} onLessons={() => setTab('learn')} onSupport={() => setTab('support')} />}
        </View>)}
        {tab === 'support' && (<View>
          <Heading title="Private support" sub="Free. Nothing here alerts anyone." />
          <TrustedContacts />
          <List items={ABUSE} />
          <Card title="Legal information">Not available yet. It will be added after legal review.</Card>
          <Card title="Service directory">Not available yet. Organisations and phone numbers are being verified.</Card>
        </View>)}
        {tab === 'learn' && (<View><Heading title="Safety lessons" sub="Prepared guidance. No lesson can guarantee safety." /><List items={LESSONS} /></View>)}
        {tab === 'helper' && (<View>
          <Heading title="Assistance Worker" sub="Demo view of what a paid assistance worker sees." />
          <Card><View style={s.between}><Text style={s.cardTitle}>{available ? 'Available' : 'Unavailable'}</Text><Switch value={available} onValueChange={setAvailable} trackColor={{ true: C.rose }} /></View></Card>
          {!accepted && <Card><View style={s.between}><Text style={[s.body, s.flex]}>DEMO ONLY: payment money is available</Text><Switch value={funded} onValueChange={setFunded} trackColor={{ true: C.green }} /></View></Card>}
          {available && searching ? (<View>
            <Card title={'New request · ' + req.left + 's'} tint>
              <Text style={[s.badge, funded ? s.reserved : s.notReserved]}>{funded ? 'DEMO · 100 birr will be reserved if you accept' : 'DEMO · Payment not reserved'}</Text>
              <Text style={s.body}>{'Asking ' + name + ', ' + HELPERS[req.helper][1] + ' away. Exact location hidden until you accept.'}</Text>
            </Card>
            <Button title="Accept request" onPress={() => setReq((r) => (r.state === 'searching' ? { ...r, state: 'accepted' } : r))} />
            <Button title="Decline" kind="outline" onPress={() => setReq(advance)} />
          </View>) : available && accepted ? (
            <Card title="Request accepted" tint>
              <Text style={[s.badge, funded ? s.reserved : s.notReserved]}>{funded ? 'DEMO · 100 birr Reserved, not yet paid' : 'DEMO · Payment not reserved'}</Text>
              <Text style={s.body}>Simulated location: 9.0100, 38.7600. Do not confront anyone or take risks.</Text>
            </Card>
          ) : <Card>No requests right now.</Card>}
        </View>)}
        {tab === 'account' && (<View>
          <Heading title="My account" sub="More features are coming." />
          <Card title="Free for emergencies">SOS, calling your contacts and violence support need no payment.</Card>
          <Card title="Not available yet">Assistance workers, identity verification, payments and fee waivers.</Card>
        </View>)}
      </ScrollView>
      <View style={s.bar}>
        {TABS.map(([key, icon, am, en]) => (
          <Pressable key={key} style={s.tab} onPress={() => setTab(key)} accessibilityRole="tab" accessibilityLabel={en}>
            <View style={[s.pill, tab === key && s.pillOn]}><Text style={s.icon}>{icon}</Text></View>
            <Text style={[s.tabText, tab === key && s.tabOn]}>{am}</Text><Text style={s.tabEn}>{en}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: C.bg },
  header: { backgroundColor: C.white, borderBottomWidth: 1, borderColor: '#E4E7EC', paddingTop: 48, paddingBottom: 14, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandRow: { flexShrink: 1, alignItems: 'flex-start', marginRight: 10 },
  tagDemo: { marginTop: 3, fontSize: 10, fontWeight: 'bold', color: '#7A4300', backgroundColor: '#FFF1D6', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  brand: { color: C.plum, fontSize: 22, fontWeight: 'bold' },
  exit: { backgroundColor: C.plum, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14 },
  exitText: { color: C.white, fontWeight: 'bold' },
  demo: { backgroundColor: '#FFF1D6', color: '#7A4300', textAlign: 'center', fontSize: 12, padding: 6 },
  content: { padding: 16, paddingBottom: 32, width: '100%', maxWidth: 560, alignSelf: 'center' },
  heading: { marginBottom: 12 },
  h1: { fontSize: 24, fontWeight: 'bold', color: C.plum },
  sub: { color: C.grey, marginTop: 4 },
  ring: { alignSelf: 'center', padding: 16, borderRadius: 130, backgroundColor: C.pink, marginVertical: 16 },
  ringOn: { backgroundColor: '#F5A9C4' },
  sos: { width: 180, height: 180, borderRadius: 90, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  sosText: { color: C.white, fontSize: 48, fontWeight: 'bold' },
  sosSub: { color: C.white, fontSize: 16 },
  card: { backgroundColor: C.white, borderRadius: 16, padding: 16, marginVertical: 6, borderWidth: 1, borderColor: '#EFE6EE' },
  tint: { backgroundColor: C.pink, borderColor: '#F5C9DB' },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: C.plum, flexShrink: 1 },
  body: { fontSize: 15, lineHeight: 22, color: '#453B4F', marginTop: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  chev: { fontSize: 22, color: C.rose },
  badge: { alignSelf: 'flex-start', marginTop: 8, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, fontSize: 12, fontWeight: 'bold' },
  reserved: { backgroundColor: '#DDF2E6', color: C.green },
  notReserved: { backgroundColor: '#FFF1D6', color: '#7A4300' },
  btn: { borderRadius: 14, padding: 16, alignItems: 'center', marginVertical: 6, borderWidth: 1, borderColor: C.rose },
  primary: { backgroundColor: C.rose },
  light: { backgroundColor: C.pink, borderColor: C.pink },
  outline: { backgroundColor: C.white },
  btnText: { color: C.white, fontSize: 16, fontWeight: 'bold' },
  btnTextAlt: { color: C.rose },
  pressed: { opacity: 0.7 },
  bar: { flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderColor: '#EFE6EE', paddingTop: 8, paddingBottom: 14 },
  tab: { flex: 1, alignItems: 'center' },
  pill: { paddingHorizontal: 14, paddingVertical: 3, borderRadius: 14 },
  pillOn: { backgroundColor: C.pink },
  icon: { fontSize: 18 },
  tabText: { fontSize: 12, color: C.grey, marginTop: 2 },
  tabOn: { color: C.rose, fontWeight: 'bold' },
  tabEn: { fontSize: 10, color: C.grey },
  welcome: { flex: 1, backgroundColor: C.bg },
  welcomeIn: { padding: 24, paddingTop: 72 },
  logo: { fontSize: 44, fontWeight: 'bold', color: C.rose, textAlign: 'center' },
  tag: { textAlign: 'center', color: C.grey, fontSize: 16, marginBottom: 24 },
  notes: { flex: 1, backgroundColor: C.white, padding: 24, paddingTop: 64 },
  notesTitle: { fontSize: 24, color: '#222' },
});