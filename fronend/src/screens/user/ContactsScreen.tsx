import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Plus, Pencil, Trash2, Phone, Star, ShieldAlert } from "lucide-react";
import { useAppState, addContact, updateContact, removeContact } from "../../lib/store";
import type { ContactChannel, TrustedContact } from "../../types";
import AppHeader from "../../components/AppHeader";
import { Button, Card, Input, ConfirmDialog, Avatar, EmptyState } from "../../components/kit";

const CHANNEL_LABELS: Record<ContactChannel, string> = {
  sms: "SMS link",
  voice: "Voice call",
  both: "SMS + Voice",
};

export default function ContactsScreen() {
  const { contacts } = useAppState();
  const reduce = useReducedMotion();
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState("");
  const [channel, setChannel] = useState<ContactChannel>("sms");
  const [isEmergency, setIsEmergency] = useState(true);

  const resetForm = () => {
    setName("");
    setPhone("");
    setRelation("");
    setChannel("sms");
    setIsEmergency(true);
    setEditId(null);
    setFormOpen(false);
  };

  const startEdit = (c: TrustedContact) => {
    setName(c.name);
    setPhone(c.phone);
    setRelation(c.relation || "");
    setChannel(c.channel || "sms");
    setIsEmergency(c.isEmergency);
    setEditId(c.id);
    setFormOpen(true);
  };

  const save = () => {
    if (!name.trim() || !phone.trim()) return;
    if (editId) {
      updateContact(editId, {
        name: name.trim(),
        phone: phone.trim(),
        relation: relation.trim() || undefined,
        channel,
        isEmergency,
      });
    } else {
      addContact({
        id: `c-${Date.now()}`,
        name: name.trim(),
        phone: phone.trim(),
        relation: relation.trim() || undefined,
        channel,
        isEmergency,
      });
    }
    resetForm();
  };

  const confirmDelete = () => {
    if (deleteId) removeContact(deleteId);
    setDeleteId(null);
  };

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Trusted Contacts" subtitle="1-tap calling & SOS circle" />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-[18px] font-bold text-[#102A43]">Your Trusted Circle</h1>
            <p className="text-[13px] text-[#486581]">
              {contacts.length} saved · Up to 5 sync for SOS tracking links
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              resetForm();
              setFormOpen(true);
            }}
            className="!min-h-[40px] !px-3.5 !text-[13px]"
          >
            <Plus className="h-4 w-4" /> Add Contact
          </Button>
        </div>

        {/* Trust safety warning */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#F0D9A8] bg-[#FBF3DF]/70 px-3.5 py-2.5 text-[12px] leading-relaxed text-[#486581]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
          <span>
            <strong className="text-[#102A43]">Trust check:</strong> Only add people who protect your privacy. During SOS, up to 5 synced contacts receive scoped tracking links (revoked automatically on cancel/complete).
          </span>
        </div>

        {/* Add/Edit form */}
        <AnimatePresence>
          {formOpen && (
            <motion.div
              initial={reduce ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduce ? undefined : { opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <Card className="space-y-3">
                <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tigist Alemu" />
                <Input label="Phone Number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+251 9XX XXX XXX" />
                <Input label="Relationship (optional)" value={relation} onChange={(e) => setRelation(e.target.value)} placeholder="e.g. Sister, Neighbor, Friend" />

                <div>
                  <span className="mb-1.5 block text-[13px] font-semibold text-[#102A43]">SOS Alert Channel</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(["sms", "voice", "both"] as ContactChannel[]).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setChannel(ch)}
                        className={`min-h-[38px] rounded-xl text-[12px] font-semibold ${
                          channel === ch
                            ? "bg-[#102A43] text-white"
                            : "border border-[#D9E2EC] bg-[#F8F9FA] text-[#486581]"
                        }`}
                      >
                        {CHANNEL_LABELS[ch]}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between rounded-xl border border-[#D9E2EC] bg-[#F8F9FA] px-4 py-3">
                  <span className="flex items-center gap-2 text-[14px] font-semibold text-[#102A43]">
                    <Star className={`h-4 w-4 ${isEmergency ? "fill-[#B45309] text-[#B45309]" : "text-[#829AB1]"}`} />
                    Star as priority emergency responder
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isEmergency}
                    onClick={() => setIsEmergency(!isEmergency)}
                    className={`relative h-7 w-12 rounded-full transition-colors ${isEmergency ? "bg-[#1E7F74]" : "bg-[#D9E2EC]"}`}
                  >
                    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${isEmergency ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </label>

                <div className="flex gap-2">
                  <Button variant="outline" full onClick={resetForm}>Cancel</Button>
                  <Button full onClick={save} disabled={!name.trim() || !phone.trim()}>{editId ? "Update" : "Save Contact"}</Button>
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Contact List */}
        {contacts.length === 0 ? (
          <EmptyState
            icon={<Phone className="h-6 w-6" />}
            title="No trusted contacts yet"
            body="Add 2–3 reliable people so you can reach them in one tap from Home."
          />
        ) : (
          <ul className="space-y-2.5">
            {contacts.map((c) => (
              <li key={c.id}>
                <Card className="flex items-center gap-3 !py-3">
                  <Avatar name={c.name} size={42} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#102A43]">
                      <span className="truncate">{c.name}</span>
                      {c.isEmergency && <Star className="h-3.5 w-3.5 shrink-0 fill-[#B45309] text-[#B45309]" />}
                    </p>
                    <p className="truncate text-[13px] text-[#486581]">
                      {c.phone} · {CHANNEL_LABELS[c.channel || "sms"]}
                      {c.relation ? ` · ${c.relation}` : ""}
                    </p>
                  </div>

                  <a
                    href={`tel:${c.phone.replace(/\s+/g, "")}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#E6F4F1] text-[#1E7F74] hover:bg-[#1E7F74] hover:text-white"
                    aria-label={`Call ${c.name}`}
                    title={`Call ${c.name}`}
                  >
                    <Phone className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#627D98] hover:bg-[#EAF2FB] hover:text-[#102A43]"
                    aria-label={`Edit ${c.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteId(c.id)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#627D98] hover:bg-[#FEF3F2] hover:text-[#D92D20]"
                    aria-label={`Remove ${c.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteId}
        title="Remove this contact?"
        body="They will be removed from your quick-call circle on this device."
        confirmLabel="Remove"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
