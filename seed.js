import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebaseConfig.js";

const DEFAULT_PASSWORD = process.env.TEST_PASSWORD || "Test1234!";

const TEST_ACCOUNTS = [
  {
    email: process.env.WOMAN_EMAIL || "woman@alehulish.test",
    name: "Test Woman",
    role: "woman",
    status: "active"
  },
  {
    email: process.env.HELPER1_EMAIL || "helper1@alehulish.test",
    name: "Test Helper 1",
    role: "helper",
    status: "active",
    helperStatus: "available",
    location: { lat: 9.03, lng: 38.74 }
  },
  {
    email: process.env.HELPER2_EMAIL || "helper2@alehulish.test",
    name: "Test Helper 2",
    role: "helper",
    status: "active",
    helperStatus: "available",
    location: { lat: 9.10, lng: 38.80 }
  }
];

async function getOrCreateUser(email, password) {
  try {
    return await createUserWithEmailAndPassword(auth, email, password);
  } catch (err) {
    if (err?.code === "auth/email-already-in-use") {
      return await signInWithEmailAndPassword(auth, email, password);
    }
    throw err;
  }
}

async function seed() {
  console.log("Seeding test users and helpers in Firestore...");
  for (const account of TEST_ACCOUNTS) {
    try {
      const cred = await getOrCreateUser(account.email, DEFAULT_PASSWORD);
      const uid = cred.user.uid;

      await setDoc(doc(db, "users", uid), {
        name: account.name,
        role: account.role,
        status: account.status
      });

      if (account.role === "helper") {
        await setDoc(doc(db, "helpers", uid), {
          status: account.helperStatus,
          location: account.location,
          updatedAt: serverTimestamp()
        });
      }

      console.log(`Seeded ${account.role}: ${account.email} (uid: ${uid})`);
      await signOut(auth);
    } catch (error) {
      console.error(`Failed for ${account.email}: ${error.code || error.message}`);
    }
  }
  console.log("Done. If you have not published firestore.rules yet, do that now in Firebase Console.");
  process.exit(0);
}

seed();
