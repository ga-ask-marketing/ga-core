// One status list for every request tool, so the hub, emails and Ask Marketing all say the same thing.
export const STATUS = {
  received:          { label: 'Received',          tone: 'neutral' },
  building:          { label: 'Building',          tone: 'info'    },
  ready_for_review:  { label: 'Ready for review',  tone: 'gold'    },
  changes_requested: { label: 'Changes requested', tone: 'info'    },
  needs_fix:         { label: 'Needs a fix',       tone: 'alert'   },
  with_marketing:    { label: 'With Marketing',    tone: 'neutral' },
  approved:          { label: 'Approved',          tone: 'success' },
  scheduled:         { label: 'Scheduled',         tone: 'success' },
  posted:            { label: 'Posted',            tone: 'success' },
};

export function statusLabel(key) {
  return STATUS[key]?.label ?? key;
}

export function statusTone(key) {
  return STATUS[key]?.tone ?? 'neutral';
}

// The shape every app's GET /api/status/mine returns, so the hub can merge them.
// { tool: 'design'|'outreach'|'kickoff', items: [{ id, title, status, updated_at, url }] }
export const TOOLS = {
  outreach: 'Outreach Request',
  design: 'Design Request',
  kickoff: 'Kickoff Video',
};
