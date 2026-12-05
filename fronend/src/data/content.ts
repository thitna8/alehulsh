/** Curated content for Alehulish — lessons, support directory, Ethiopian legal note, coach Q&A. */

export interface Lesson {
  id: string;
  title: string;
  body: string[];
  tips: string[];
}

export interface LessonCategory {
  id: string;
  title: string;
  description: string;
  lessons: Lesson[];
}

export interface SafetyTip {
  id: string;
  title: string;
  summary: string;
  tag: string;
}

export const SAFETY_TIPS: SafetyTip[] = [
  {
    id: "tip-1",
    title: "Trust early discomfort",
    summary: "If a street or ride feels wrong, step into an open shop or change direction early. You never owe anyone politeness over your safety.",
    tag: "Street Awareness",
  },
  {
    id: "tip-2",
    title: "Arm Voice Guard on night commutes",
    summary: "Turn on Voice Guard before walking alone and keep your screen awake in your pocket so a wake phrase triggers the 5s SOS countdown.",
    tag: "Voice Guard",
  },
  {
    id: "tip-3",
    title: "Share a 1-word code with family",
    summary: "Agree on a calm code word with a trusted contact that secretly means 'call me or come meet me now.'",
    tag: "Trusted Circle",
  },
  {
    id: "tip-4",
    title: "Keep an emergency grab bag",
    summary: "Keep a copy of your ID, small cash, charger, and key phone numbers where you can reach them in under a minute.",
    tag: "Preparedness",
  },
];

export const DV_GUARANTEE_NOTICE = {
  title: "100% Free & Private — Zero Automatic Alerts",
  summary:
    "This Support Hub requires no registration fee or monthly payment. Nothing you read, tap, or save as a private note ever notifies helpers, contacts, or authorities automatically.",
};

export const DEVICE_MONITORING_WARNING =
  "Safety Warning: Quick Exit, app lock, neutral notifications, and history clearing reduce casual discovery, but phone monitoring (spyware, shared cloud backups, call logs, or someone watching your screen) may still expose use.";

export const PRIVATE_RECORDING_DISCLAIMER =
  "Stored privately on this device only. Never uploaded or shared automatically. Court acceptance is not promised.";

export interface AbuseType {
  id: string;
  title: string;
  description: string;
}

export const ABUSE_TYPES: AbuseType[] = [
  {
    id: "physical",
    title: "Physical Abuse",
    description:
      "Hitting, pushing, slapping, choking, burning, throwing objects, blocking exits, or threatening physical harm.",
  },
  {
    id: "sexual",
    title: "Sexual Abuse",
    description:
      "Any forced, coerced, or non-consensual sexual act, unwanted touching, or reproductive coercion — regardless of relationship or marriage.",
  },
  {
    id: "emotional",
    title: "Emotional Abuse",
    description:
      "Constant humiliation, insults, belittling, blaming you for their violence, or destroying your sense of self-worth.",
  },
  {
    id: "psychological",
    title: "Psychological Abuse",
    description:
      "Intimidation, stalking, threats to harm you, your children, or pets, gaslighting, and creating constant fear.",
  },
  {
    id: "economic",
    title: "Economic Abuse",
    description:
      "Controlling all household money, taking your earnings, forbidding you from working or studying, or hiding financial resources.",
  },
  {
    id: "controlling",
    title: "Controlling Behaviour",
    description:
      "Isolating you from family and friends, dictating where you go, what you wear, or demanding constant check-ins.",
  },
  {
    id: "tech",
    title: "Technology-Based Abuse",
    description:
      "Monitoring your phone, demanding passwords, tracking your GPS location, installing spyware, or threatening to share private photos.",
  },
];

export const ETHIOPIAN_LEGAL_INFO = {
  reviewStatus: "Pending review by Ethiopian lawyers before public release",
  headline: "Ethiopian Criminal Code — Important Legal Note",
  maritalRapeNotice:
    "The Ethiopian Criminal Code rape provision currently excludes rape within marriage. Even where marital rape is excluded under that specific provision, other legal protections (such as bodily injury, assault, grave injury, intimidation, and family-law remedies) and support services still exist.",
  referralGuidance:
    "You still deserve safety, medical care, and legal help. Contact a legal aid clinic, women's shelter, health worker, or police Family & Child Protection unit listed below.",
};

export interface DirectoryEntry {
  id: string;
  name: string;
  category: string;
  contact: string;
  tel: string | null;
  hours: string;
  lastVerified: string;
  expiresAt: string;
  notes: string;
}

export const SERVICE_DIRECTORY: DirectoryEntry[] = [
  {
    id: "police-emergency",
    name: "Ethiopian Federal Police Emergency",
    category: "Emergency / Police",
    contact: "991 (Verify local regional line before launch)",
    tel: "tel:991",
    hours: "24/7",
    lastVerified: "2026-12-05",
    expiresAt: "2027-03-05",
    notes: "Direct emergency dispatch. Tapping Call opens your phone dialer.",
  },
  {
    id: "ewla-legal",
    name: "Ethiopian Women Lawyers Association (EWLA)",
    category: "Legal Aid",
    contact: "Confirm active Addis Ababa & regional helpline",
    tel: null,
    hours: "Mon–Fri, 08:30–17:00 EAT",
    lastVerified: "2026-12-05",
    expiresAt: "2027-01-15",
    notes: "Free legal counseling, protection guidance, and court representation referrals.",
  },
  {
    id: "awsad-shelter",
    name: "Women's Safe House & Psychosocial Support (AWSAD / Shelters)",
    category: "Shelter & Psychosocial",
    contact: "Confidential intake via verified referral",
    tel: null,
    hours: "24/7 crisis intake",
    lastVerified: "2026-12-05",
    expiresAt: "2027-01-15",
    notes: "Temporary safe shelter, trauma counseling, and medical/legal referrals. Shelter addresses are never published publicly.",
  },
  {
    id: "one-stop-medical",
    name: "Hospital One-Stop Center (GBV Medical & Forensic Care)",
    category: "Healthcare & Medical",
    contact: "Nearest public referral hospital emergency desk",
    tel: null,
    hours: "24/7 Emergency",
    lastVerified: "2026-12-05",
    expiresAt: "2027-03-05",
    notes: "Seek medical care promptly (ideally within 72 hours after sexual assault) for emergency healthcare, PEP, and documentation.",
  },
];

export function isDirectoryEntryExpired(entry: DirectoryEntry, nowDate = new Date()): boolean {
  if (!entry?.expiresAt) return false;
  const expiryMs = Date.parse(`${entry.expiresAt}T23:59:59Z`);
  if (!Number.isFinite(expiryMs)) return false;
  return nowDate.getTime() > expiryMs;
}

export const LESSON_CATEGORIES: LessonCategory[] = [
  {
    id: "street",
    title: "Street Safety",
    description: "Everyday awareness and movement in the city.",
    lessons: [
      {
        id: "street-1",
        title: "Walking with Awareness",
        body: [
          "Most street incidents happen when attention is divided. Before you leave, decide on your route and tell someone where you are going. Keep your phone charged, but avoid walking while absorbed in it.",
          "Stay in well-lit areas and prefer streets with active shops or foot traffic, especially after dark. If a route feels wrong, trust that feeling — turn around, cross the street, or step into a shop. There is no obligation to keep walking a path that makes you uneasy.",
          "Position yourself so you can see approaching people and vehicles. When passing someone, leave space and keep moving toward a public spot. Your awareness is not paranoia; it is simply information.",
        ],
        tips: ["Share your route with a trusted contact", "Prefer lit, busy streets after dark", "Trust your instincts and change course early"],
      },
      {
        id: "street-2",
        title: "Using Public Transport Safely",
        body: [
          "Minibuses and taxis are part of daily life. Sit near the driver or in a busier row when possible. Note the vehicle plate and share it with a contact if you travel alone at night.",
          "Have your fare ready so you are not displaying cash for long. When your stop approaches, move toward the door early rather than pushing through at the last moment.",
          "If a driver takes an unexpected route or behaves in a way that worries you, ask to be let out at the next public spot. You are allowed to say no to continuing a journey.",
        ],
        tips: ["Note the plate number on night trips", "Sit near other passengers or the driver", "Ask to stop at any public location"],
      },
    ],
  },
  {
    id: "digital",
    title: "Digital Safety",
    description: "Protecting your accounts, location, and privacy online.",
    lessons: [
      {
        id: "digital-1",
        title: "Strong Accounts, Fewer Doors",
        body: [
          "Every account you own is a door. Use a different password for each important account, and turn on two-step verification wherever it is offered. A password manager or even a written list kept somewhere private is far safer than reusing one password everywhere.",
          "Be careful with links sent by message, even from people you know — accounts get copied. When in doubt, open the app yourself instead of tapping the link.",
          "Review what your social accounts share publicly. Location tags on photos can reveal where you live or work. Turning off precise location sharing on apps you rarely use closes doors you forgot were open.",
        ],
        tips: ["Different password per account", "Enable two-step verification", "Remove location tags from photos"],
      },
      {
        id: "digital-2",
        title: "Handling Online Harassment",
        body: [
          "Harassment online can feel endless, but you control the channels. Screenshot first — messages, usernames, and times — before blocking or reporting. Evidence matters if you later choose to report to a platform or authority.",
          "Block and restrict freely. You do not owe anyone a response. Most platforms let you filter comments, limit who can message you, and report accounts in bulk.",
          "If harassment escalates to threats or the sharing of private images, that is serious. Keep everything, tell a trusted person, and consider reporting it. You are not overreacting.",
        ],
        tips: ["Screenshot before you block", "Use platform reporting tools", "Tell someone you trust"],
      },
    ],
  },
  {
    id: "home",
    title: "Home & Personal Safety",
    description: "Making your living space secure and planning for conflict.",
    lessons: [
      {
        id: "home-1",
        title: "Securing Your Space",
        body: [
          "Simple measures raise the effort needed to enter uninvited. Check that doors close fully and locks work. A stick-on door sensor or even a chair under a handle can give you warning and time.",
          "Keep a charged phone and a small emergency bag near your bed with ID, cash, a change of clothes, and any medication. You should be able to leave in under a minute if you need to.",
          "Know your exits. If you live in a building, identify at least two ways out and where neighbors you trust are. Safety planning is quiet work that pays off in a single second.",
        ],
        tips: ["Keep an emergency bag ready", "Check locks and exits regularly", "Identify trusted neighbors"],
      },
      {
        id: "home-2",
        title: "Safety Planning in Conflict",
        body: [
          "If there is tension or violence at home, a plan reduces panic. Identify the safest room — one with a door to outside and no weapons — and agree on a code word with a trusted contact that means 'call for help'.",
          "Document incidents with dates and, if safe, photos. This record can matter later. Keep copies somewhere outside the home, such as with a friend or in a private cloud folder.",
          "Leaving is the most dangerous moment. If you decide to go, choose a time when the home is calm, take your emergency bag, and let a trusted contact know you are moving. Support is available — see the Support hub.",
        ],
        tips: ["Agree on a code word", "Keep documents off-site", "Leave when calm, not in the moment"],
      },
    ],
  },
  {
    id: "travel",
    title: "Travel & Night Safety",
    description: "Moving between places with confidence after dark or on trips.",
    lessons: [
      {
        id: "travel-1",
        title: "Traveling Alone",
        body: [
          "Solo travel is safe more often than people fear, but small habits matter. Share your itinerary and lodging with a trusted contact and check in at agreed times. Keep one backup copy of your ID separate from the rest.",
          "Arrive in daylight when possible. If your journey runs late, arrange transport in advance rather than accepting rides from strangers at the terminal.",
          "Stay aware in new places: learn one local phrase for help, know where the nearest police station or hospital is, and keep your phone's emergency contacts set before you leave home.",
        ],
        tips: ["Share itinerary and check in", "Pre-arrange late-night transport", "Locate help points on arrival"],
      },
      {
        id: "travel-2",
        title: "After Dark in Public",
        body: [
          "Nightlife is your right. Plan how you will get home before you go out, and keep that option charged and confirmed. If plans change, re-arrange rather than improvising a ride at the door.",
          "Watch your drink and never accept one opened in front of you from someone you do not trust. If you feel suddenly unwell in a way that does not match what you drank, tell a staff member and leave with a friend.",
          "Walk with purpose toward lit, busy routes. If you think you are being followed, cross the street, change direction, and head to an open shop or a group of people. Call a contact so they hear the situation.",
        ],
        tips: ["Confirm your ride home early", "Never leave a drink unattended", "Head to people if followed"],
      },
    ],
  },
  {
    id: "rights",
    title: "Knowing Your Rights",
    description: "General education on safety, reporting, and support — not legal advice.",
    lessons: [
      {
        id: "rights-1",
        title: "Reporting an Incident",
        body: [
          "You can report a crime or incident at any police station. Ask for a written record of your report and the case reference. If you are not comfortable going alone, bring a trusted person or ask an organization for support.",
          "Write down what happened as soon as you can: dates, times, names, and any witnesses. Memory fades quickly, and a clear early note is valuable.",
          "If you face violence, seek medical care even if injuries seem minor — a medical record documents what happened. Support organizations can accompany you through reporting steps.",
        ],
        tips: ["Request a written report", "Note details while fresh", "Medical records document harm"],
      },
      {
        id: "rights-2",
        title: "Asking for Help",
        body: [
          "Asking for help is not weakness. Trusted contacts, community organizations, and hotlines exist for exactly this. Start with one person or one call — you do not have to solve everything at once.",
          "When you contact an organization, you can ask what information they need, whether your details stay confidential, and what the next step looks like. Good services answer these questions clearly.",
          "If you are unsure what you need, safety guidance services can help you think through options without pressure to act. You decide the pace.",
        ],
        tips: ["Start with one call or person", "Ask how your data is handled", "You set the pace"],
      },
    ],
  },
  {
    id: "wellbeing",
    title: "Wellbeing & Recovery",
    description: "Caring for yourself before, during, and after difficult times.",
    lessons: [
      {
        id: "wellbeing-1",
        title: "After a Scare",
        body: [
          "Your body reacts to danger with adrenaline — shaking, a racing heart, or feeling numb are normal. These fade. Try slow breathing: in for four counts, out for six, a few times, until your pulse settles.",
          "Do not make big decisions in the first hours. Drink water, eat something, and be around a person or place that feels safe. Recovery of calm comes before recovery of plans.",
          "If frightening feelings last more than a couple of weeks, or you avoid places you used to go, talking to a counselor or support service can help. That is a normal next step, not a failure.",
        ],
        tips: ["Breathe slowly to settle your body", "Delay big decisions", "Persistent fear deserves support"],
      },
      {
        id: "wellbeing-2",
        title: "Building a Support Circle",
        body: [
          "Safety is social. A small circle of two or three people you can truly call at any hour is worth more than many casual contacts. Tell them plainly what support you might need.",
          "Keep your trusted contacts in the app updated, and agree how you will signal each other — a call, a message, a code word. Clear agreements make help faster.",
          "Caring for others is tiring. If you are the one people call, it is fine to say you need a moment. A sustainable circle shares the load rather than resting on one person.",
        ],
        tips: ["Two or three reliable people", "Agree on signals in advance", "Share the load"],
      },
    ],
  },
];

export interface SupportItem {
  title: string;
  content: string;
}

export interface SupportCategory {
  id: string;
  title: string;
  description: string;
  items: SupportItem[];
}

export const SUPPORT_CATEGORIES: SupportCategory[] = [
  {
    id: "dv",
    title: "Domestic Violence Support",
    description: "Confidential help for anyone facing harm at home.",
    items: [
      { title: "What you can expect", content: "Support services listen first. They can help you understand your options — staying safe now, planning, or connecting to legal help — without pressuring you to decide. Information is confidential." },
      { title: "Immediate safety", content: "If you are in danger right now, use the SOS button or your emergency call. You do not need to explain or justify it. Help is available at any hour." },
      { title: "Finding a safe place", content: "Shelter locations are not published for your safety. A verified support organization will arrange a confidential referral to a safe place when needed." },
    ],
  },
  {
    id: "healthcare",
    title: "Healthcare & Medical Care",
    description: "Urgent hospital care, 72-hour PEP window, and confidential clinical support.",
    items: [
      { title: "Hospital One-Stop Centers", content: "Public referral hospitals provide medical treatment, emergency contraception, HIV post-exposure prophylaxis (PEP within 72 hours), and forensic documentation." },
      { title: "Why documentation matters", content: "Even if you are unsure about reporting now, a medical visit protects your health and creates an objective record if you choose legal steps later." },
    ],
  },
  {
    id: "psychosocial",
    title: "Psychosocial & Trauma Support",
    description: "Emotional support, peer counseling, and recovery without pressure.",
    items: [
      { title: "Trauma-informed counseling", content: "Trained counselors listen without judgment and help you regain calm, plan next steps at your pace, and connect with safe housing if needed." },
      { title: "Confidentiality", content: "You can speak with a counselor without giving your full identity upfront. Ask how notes are stored before sharing details." },
    ],
  },
  {
    id: "legal",
    title: "Ethiopian Legal Rights (General)",
    description: "General education about Ethiopian legal protections — not legal advice.",
    items: [
      { title: ETHIOPIAN_LEGAL_INFO.headline, content: ETHIOPIAN_LEGAL_INFO.maritalRapeNotice },
      { title: "Getting legal representation", content: ETHIOPIAN_LEGAL_INFO.referralGuidance },
      { title: "Review notice", content: `${ETHIOPIAN_LEGAL_INFO.reviewStatus}. For advice on your situation, consult EWLA or a qualified lawyer.` },
    ],
  },
  {
    id: "confidential",
    title: "Confidentiality & Device Safety",
    description: "How your privacy is protected when you reach out.",
    items: [
      { title: "Your data stays local", content: "In this prototype, private notes and contacts stay on your device. In production, precise location is only shared with an Assistance Worker after they accept your SOS." },
      { title: "Device monitoring warning", content: DEVICE_MONITORING_WARNING },
    ],
  },
];

export interface CoachQA {
  question: string;
  answer: string;
}

export const COACH_QA: CoachQA[] = [
  { question: "How do I stay safe walking home at night?", answer: "Choose lit, busy streets and keep your phone charged. Share your route with a trusted contact and walk with awareness rather than headphones in. If a path feels wrong, change it early — step into a shop or cross the street. You never have to keep walking a route that worries you." },
  { question: "What should I do if someone is following me?", answer: "Do not go home. Head toward people — an open shop, a group, a station. Cross the street and change direction to confirm. Call a trusted contact so they can hear what is happening, and if you feel threatened, use your SOS button. Being followed is frightening; your reaction is not an overreaction." },
  { question: "How do I set up trusted contacts?", answer: "Open Contacts from the bottom navigation bar and add a name and phone number for each person you trust. Mark the most reliable ones as emergency contacts so they appear for 1-tap calling on Home. Keep the list small and current — two or three people you can truly call at any hour." },
  { question: "Is my location private?", answer: "In this prototype, all data stays on your device. In the live app, your precise location is shared only with an Assistance Worker after they accept your request. You can turn off location sharing anytime in settings, and that never blocks your SOS." },
  { question: "What if I face harassment online?", answer: "Screenshot everything first — messages, usernames, times — then block and report the account. You do not owe anyone a reply. If it escalates to threats or private images being shared, keep the evidence and tell someone you trust; reporting to a platform or authority can help." },
  { question: "How can I help a friend in a difficult home?", answer: "Listen without judgment and let them lead the timing. Offer practical help: watch their children, keep a bag at your place, be the contact for a code word. Encourage them to look at the Support hub when ready. Do not pressure a decision — safety plans work best when the person owns them." },
  { question: "What should I include in an emergency bag?", answer: "ID and copies, some cash, a phone charger, a change of clothes, any medication, and a list of important numbers. Keep it somewhere you can grab in under a minute, like near your bed or by the door. Check it every few months so nothing expires." },
  { question: "When should I call for emergency help?", answer: "Any time you feel unsafe or see someone else in danger, you can use SOS or call 991. You do not need to be certain something terrible has happened — feeling threatened is enough reason. It is always better to call and be safe than to wait." },
];

export const COACH_DISCLAIMER =
  "Educational assistant — puts escape & help first, teaches no fighting, and does not replace 991 or professionals.";
