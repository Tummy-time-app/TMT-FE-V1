import { NIGERIAN_STATES } from "@/lib/states";
import { Select } from "./Form";

/** Stores, riders and delivery zones are matched by state, so it is picked, not typed. */
export function StateSelect({ label = "State", value, onChange }: { label?: string; value: string; onChange: (state: string) => void }) {
  return (
    <Select label={label} value={NIGERIAN_STATES.includes(value) ? value : ""} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>Choose a state</option>
      {NIGERIAN_STATES.map((s) => <option key={s} value={s}>{s === "FCT" ? "Abuja (FCT)" : s}</option>)}
    </Select>
  );
}
