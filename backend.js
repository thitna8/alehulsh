import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import {
  Timestamp,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from "firebase/firestore";
import { auth, db } from "./firebaseConfig.js";

const VALID_HELPER_STATUSES = new Set(["available", "busy", "offline"]);
const OFFER_WINDOW_MS = 10_000;

function requireUid() {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error("Authentication required: sign in first.");
  }
  return uid;
}

function validateLocation(location) {
  if (!location || typeof location !== "object") {
    throw new Error("Location must be an object with { lat, lng }.");
  }
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new Error("Invalid latitude: must be a number between -90 and 90.");
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new Error("Invalid longitude: must be a number between -180 and 180.");
  }
  return { lat, lng };
}

function toApproxLocation(location) {
  const { lat, lng } = validateLocation(location);
  return {
    lat: Math.round(lat * 100) / 100,
    lng: Math.round(lng * 100) / 100
  };
}

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

function calculateDistanceKm(a, b) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * sinLng * sinLng;
  const km = 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.round(km * 100) / 100;
}

async function findNearestHelper(referenceLocation, excludeIds = []) {
  const excluded = new Set(excludeIds.filter(Boolean));
  const q = query(collection(db, "helpers"), where("status", "==", "available"));
  const snapshot = await getDocs(q);

  let best = null;
  snapshot.forEach((helperDoc) => {
    if (excluded.has(helperDoc.id)) {
      return;
    }
    const data = helperDoc.data();
    if (!data?.location || typeof data.location.lat !== "number" || typeof data.location.lng !== "number") {
      return;
    }
    const dist = calculateDistanceKm(referenceLocation, data.location);
    if (!best || dist < best.distanceKm) {
      best = { helperId: helperDoc.id, distanceKm: dist };
    }
  });

  return best;
}

function buildOfferFields(nearestHelper, triedHelperIds) {
  if (!nearestHelper) {
    return {
      status: "none",
      offeredHelperId: null,
      distanceKm: null,
      triedHelperIds,
      offerExpiresAt: null
    };
  }
  return {
    status: "offered",
    offeredHelperId: nearestHelper.helperId,
    distanceKm: nearestHelper.distanceKm,
    triedHelperIds: [...triedHelperIds, nearestHelper.helperId],
    offerExpiresAt: Timestamp.fromMillis(Date.now() + OFFER_WINDOW_MS)
  };
}

/**
 * Sign in with email and password and return user id and role.
 */
export async function signIn(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const uid = credential.user.uid;
  const userSnap = await getDoc(doc(db, "users", uid));

  if (!userSnap.exists()) {
    throw new Error(`User profile not found at users/${uid}.`);
  }

  const profile = userSnap.data();
  return {
    uid,
    role: profile.role,
    name: profile.name ?? null,
    status: profile.status ?? "active"
  };
}

/**
 * Sign out the current user.
 */
export async function signOutUser() {
  await signOut(auth);
}

/**
 * Update helper availability status and approximate location.
 */
export async function setAvailability(status, location) {
  const uid = requireUid();
  if (!VALID_HELPER_STATUSES.has(status)) {
    throw new Error(`Invalid helper status "${status}". Expected: available, busy, or offline.`);
  }
  const approx = toApproxLocation(location);

  await setDoc(doc(db, "helpers", uid), {
    status,
    location: approx,
    updatedAt: serverTimestamp()
  });

  return { uid, status, location: approx };
}

/**
 * Create a new SOS request, store exact location privately, and offer to nearest available helper.
 */
export async function createRequest(location) {
  const uid = requireUid();
  const exactLocation = validateLocation(location);
  const approxLocation = toApproxLocation(exactLocation);

  const requestRef = doc(collection(db, "requests"));
  const nearest = await findNearestHelper(exactLocation, [uid]);
  const offerFields = buildOfferFields(nearest, []);

  await setDoc(requestRef, {
    womanId: uid,
    acceptedHelperId: null,
    declinedHelperIds: [],
    approxLocation,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    acceptedAt: null,
    cancelledAt: null,
    ...offerFields
  });

  const privateLocationRef = doc(db, "requests", requestRef.id, "private", "location");
  await setDoc(privateLocationRef, {
    lat: exactLocation.lat,
    lng: exactLocation.lng,
    updatedAt: serverTimestamp()
  });

  return {
    id: requestRef.id,
    status: offerFields.status,
    offeredHelperId: offerFields.offeredHelperId,
    distanceKm: offerFields.distanceKm,
    triedHelperIds: offerFields.triedHelperIds
  };
}

/**
 * Subscribe to real-time changes on a specific request. Returns an unsubscribe function.
 */
export function watchRequest(id, callback, onError) {
  requireUid();
  return onSnapshot(
    doc(db, "requests", id),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback({ id: snap.id, ...snap.data() });
    },
    (error) => {
      if (onError) {
        onError(error);
      }
    }
  );
}

/**
 * Subscribe to active SOS offers directed to the signed-in helper. Returns an unsubscribe function.
 */
export function watchOffers(callback, onError) {
  const uid = requireUid();
  const q = query(collection(db, "requests"), where("offeredHelperId", "==", uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const offers = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.status === "offered") {
          offers.push({ id: docSnap.id, ...data });
        }
      });
      callback(offers);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
    }
  );
}

/**
 * Transactionally accept a request if it is still actively offered to the signed-in helper.
 */
export async function acceptRequest(id) {
  const uid = requireUid();
  const requestRef = doc(db, "requests", id);

  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(requestRef);
    if (!snap.exists()) {
      throw new Error("Request not found.");
    }

    const data = snap.data();
    if (data.status !== "offered" || data.offeredHelperId !== uid) {
      throw new Error("Offer is no longer active or was not offered to you.");
    }

    transaction.update(requestRef, {
      status: "accepted",
      acceptedHelperId: uid,
      acceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return {
      id: snap.id,
      status: "accepted",
      acceptedHelperId: uid
    };
  });
}

/**
 * Record that the currently offered helper declined the request.
 */
export async function declineRequest(id) {
  const uid = requireUid();
  const requestRef = doc(db, "requests", id);

  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(requestRef);
    if (!snap.exists()) {
      throw new Error("Request not found.");
    }

    const data = snap.data();
    if (data.status !== "offered" || data.offeredHelperId !== uid) {
      throw new Error("Offer is no longer active or was not offered to you.");
    }

    transaction.update(requestRef, {
      status: "declined",
      offeredHelperId: null,
      acceptedHelperId: null,
      declinedHelperIds: arrayUnion(uid),
      updatedAt: serverTimestamp()
    });

    return {
      id: snap.id,
      status: "declined"
    };
  });
}

/**
 * Offer the request to the next nearest untried helper, or set status to "none" if none remain.
 */
export async function offerNext(id, triedIds = []) {
  const uid = requireUid();
  const requestRef = doc(db, "requests", id);
  const requestSnap = await getDoc(requestRef);

  if (!requestSnap.exists()) {
    throw new Error("Request not found.");
  }

  const data = requestSnap.data();
  if (data.womanId !== uid) {
    throw new Error("Only the woman who created the request can advance offers.");
  }

  if (data.status === "accepted" || data.status === "cancelled" || data.status === "completed") {
    return {
      id: requestSnap.id,
      status: data.status,
      offeredHelperId: data.offeredHelperId ?? null,
      distanceKm: data.distanceKm ?? null,
      triedHelperIds: data.triedHelperIds ?? []
    };
  }

  const mergedTried = Array.from(
    new Set([
      ...(Array.isArray(data.triedHelperIds) ? data.triedHelperIds : []),
      ...(Array.isArray(data.declinedHelperIds) ? data.declinedHelperIds : []),
      ...(Array.isArray(triedIds) ? triedIds : [])
    ])
  );

  let referenceLocation = data.approxLocation;
  const privateSnap = await getDoc(doc(db, "requests", id, "private", "location"));
  if (privateSnap.exists()) {
    const priv = privateSnap.data();
    if (typeof priv.lat === "number" && typeof priv.lng === "number") {
      referenceLocation = { lat: priv.lat, lng: priv.lng };
    }
  }

  const nearest = await findNearestHelper(referenceLocation, [...mergedTried, uid]);
  const offerFields = buildOfferFields(nearest, mergedTried);

  await updateDoc(requestRef, {
    ...offerFields,
    updatedAt: serverTimestamp()
  });

  return {
    id: requestSnap.id,
    status: offerFields.status,
    offeredHelperId: offerFields.offeredHelperId,
    distanceKm: offerFields.distanceKm,
    triedHelperIds: offerFields.triedHelperIds
  };
}

/**
 * Cancel an active request and revoke exact location access.
 */
export async function cancelRequest(id) {
  const uid = requireUid();
  const requestRef = doc(db, "requests", id);
  const snap = await getDoc(requestRef);

  if (!snap.exists()) {
    throw new Error("Request not found.");
  }
  if (snap.data().womanId !== uid) {
    throw new Error("Only the woman who created the request can cancel it.");
  }

  await updateDoc(requestRef, {
    status: "cancelled",
    offeredHelperId: null,
    acceptedHelperId: null,
    offerExpiresAt: null,
    cancelledAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  return { id, status: "cancelled" };
}

/**
 * Read the exact location for a request (allowed only for the woman or the currently accepted helper).
 */
export async function getLocation(id) {
  requireUid();
  const locSnap = await getDoc(doc(db, "requests", id, "private", "location"));
  if (!locSnap.exists()) {
    return null;
  }
  const data = locSnap.data();
  return {
    lat: data.lat,
    lng: data.lng,
    updatedAt: data.updatedAt ?? null
  };
}

export default {
  signIn,
  signOutUser,
  setAvailability,
  createRequest,
  watchRequest,
  watchOffers,
  acceptRequest,
  declineRequest,
  offerNext,
  cancelRequest,
  getLocation
};
