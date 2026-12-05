import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { setRole } from "../lib/store";
import { authService } from "../services/auth";
import type { Role } from "../types";
import { Button, Card, Input } from "./kit";

export default function Login() {
  const [selectedRole, setSelectedRole] = useState<Role>("user");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authService.signInDemo(selectedRole, name);
      setRole(selectedRole);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="h-5 w-5 text-[#1E7F74]" />
        <div>
          <h2 className="font-display text-[17px] font-bold text-[#102A43]">Demo Role Sign-In</h2>
          <p className="text-[12px] text-[#486581]">Select a role for this local session</p>
        </div>
      </div>

      <form onSubmit={(e) => void handleSignIn(e)} className="space-y-3">
        <div className="grid grid-cols-3 gap-1.5">
          {(["user", "worker", "admin"] as Role[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSelectedRole(r)}
              className={`min-h-[38px] rounded-xl text-[12px] font-semibold capitalize ${
                selectedRole === r ? "bg-[#102A43] text-white" : "border border-[#D9E2EC] bg-[#F8F9FA] text-[#486581]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        <Input
          label="Display Name (optional)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Selam Abebe"
        />
        <Button type="submit" full disabled={loading}>
          Continue as {selectedRole}
        </Button>
      </form>
    </Card>
  );
}
