// Onboarding checklist progress — derived from real state, never hard-coded.
// Shared by the Home "Get started" card and the profile menu.

export interface ChecklistInput {
  hasX: boolean;
  createdCount: number;
  ticketsArmed: number;
  activeTickets: number;
  rulesStored: boolean;
}

export type ChecklistKey = "connect-x" | "belief" | "arm" | "rules";

export interface ChecklistStep {
  key: ChecklistKey;
  label: string;
  hint: string;
  done: boolean;
  cta: string;
  href?: string;
}

export function buildChecklist(input: ChecklistInput): { steps: ChecklistStep[]; doneCount: number; total: number } {
  const steps: ChecklistStep[] = [
    {
      key: "connect-x",
      label: "Connect your X",
      hint: "Follow live theses backed by tracked X accounts",
      done: input.hasX,
      cta: "Connect",
    },
    {
      key: "belief",
      label: "State a belief",
      hint: "Turn one sentence into a live thesis",
      done: input.createdCount > 0,
      cta: "Write",
    },
    {
      key: "arm",
      label: "Track a paper position",
      hint: "Pass the rules gate, then track the thesis",
      done: input.ticketsArmed > 0 || input.activeTickets > 0,
      cta: "Open Terminal",
      href: "/terminal",
    },
    {
      key: "rules",
      label: "Tune your rules",
      hint: "Pick a preset · saved on this device",
      done: input.rulesStored,
      cta: "Tune",
      href: "/portfolio?tab=rules",
    },
  ];
  return { steps, doneCount: steps.filter((s) => s.done).length, total: steps.length };
}
