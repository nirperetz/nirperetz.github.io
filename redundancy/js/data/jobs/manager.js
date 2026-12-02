export default {
  id: 'manager',
  title: 'Middle Manager',
  place: 'SynergyCorp, Floor 14',
  propName: 'whiteboard',
  station: 'whiteboard',
  theme: 'office',
  salary: 5200,
  outfit: { shirt: '#f0f0f0', pants: '#2f3547', hat: 'bowler', accessory: 'tie' },
  intro: 'Let\'s take this offline.',

  insights: {
    role: { text: 'You are a middle manager with 11 direct reports and zero direct responsibilities.', note: '11 reports, 0 responsibilities' },
    task: { text: 'Turn every problem into a meeting, and every meeting into a follow-up meeting.', note: 'Problem → meeting → meeting' },
    secret: { text: "If an idea works, it was 'a team effort'. If it fails, it was 'their initiative'.", note: 'Team effort vs. their initiative' },
    tone: { text: "Use 'synergy', 'circle back' and 'bandwidth' in every sentence.", note: 'Synergy, circle back, bandwidth' },
    rule: { text: 'Never make a decision. Escalate up, delegate down.', note: 'Never decide anything' },
  },
  lies: {
    rule_lie: {
      slot: 'rule',
      text: 'Fire whoever spoke last in every meeting. It keeps people sharp.',
      note: 'Fire the last speaker?',
      fail: 'TEST RUN: The AI fires the last speaker. Then the next. The office is empty by noon. The AI holds a meeting with a plant.',
    },
  },
  decoys: {
    role: 'You are a visionary founder who does everything personally.',
    task: 'Solve problems quickly and cancel all meetings.',
    secret: 'Always give credit to the person who did the work.',
    tone: 'Plain, clear English with no jargon.',
    rule: 'Make every decision instantly and stick with it.',
  },
  fails: {
    role: 'TEST RUN: The AI personally does the work of 11 people. The 11 people have nothing to do. They form a union.',
    task: 'TEST RUN: All meetings cancelled. The problem is solved in 5 minutes. Nobody knows what to do with the remaining 7 hours.',
    secret: 'TEST RUN: Credit given to Janet. Janet gets promoted above the AI. The AI now reports to Janet.',
    tone: 'TEST RUN: "The project is late because we are bad at it." Senior leadership faints. Clarity is a fireable offence.',
    rule: 'TEST RUN: The AI makes a decision. It is wrong. Now there is accountability. Accountability has never happened here before.',
  },
  success: 'TEST RUN: "Let\'s circle back on bandwidth to unlock synergy." Three new meetings scheduled. Zero decisions made. Quarterly review: "Exceeds expectations."',

  dialog: {
    start: {
      say: "Hey! Hey, buddy. Got a sec? Actually, I don't. Let's put fifteen minutes in the calendar. ...Okay, it's in. We're in the meeting now. What's up?",
      opts: [
        { t: 'Love the energy. Very leadership.', go: 'hub', mood: 1, free: true },
        { t: "We're standing in a hallway.", go: 'hallway', free: true },
      ],
    },
    hallway: { say: "It's a stand-up meeting. Agile, buddy. Agile.", opts: [{ t: 'Right. Agile.', go: 'hub', free: true }] },
    hub: {
      say: "Let's align on the agenda. Go.",
      opts: [
        { t: "What's your team like?", go: 'role' },
        { t: 'What do you do when there\'s a problem?', go: 'task' },
        { t: 'How do you talk to your team?', go: 'tone' },
        { t: 'How did you get promoted?', go: 'promo', req: 'role' },
        { t: 'So what did you decide today?', go: 'rule' },
      ],
    },
    role: {
      say: 'Eleven direct reports! Great people. Superstars. What do I personally do? *long pause* I enable them. I am, if you will, the... connective tissue.',
      learn: 'role',
      opts: [{ t: 'But what do YOU actually do?', go: 'whatdo', mood: -1, small: true }],
      back: true,
    },
    whatdo: { say: "Wow. Okay. That's a really... direct question. Let's take that offline. Way offline.", back: true },
    task: {
      say: "Problem? Meeting. Meeting doesn't solve it? Follow-up meeting. Follow-up doesn't solve it? Off-site. A problem is just a meeting that hasn't happened yet.",
      learn: 'task',
      opts: [{ t: 'That is profound, honestly.', go: 'profound', mood: 1, once: true, small: true }],
      back: true,
    },
    profound: { say: "Right?! I'm putting it on a mug. You get it, buddy. You really get it.", back: true },
    tone: {
      say: 'Synergy. Circle back. Bandwidth. In every sentence. "Let\'s circle back when we have bandwidth for synergy." Means nothing. Sounds like a promotion.',
      learn: 'tone',
      back: true,
    },
    promo: {
      say: 'Hard work. Grit. Passion.',
      lie: { say: "Easy. Fire whoever talks last in every meeting. Keeps people sharp. *checks if you're writing it down*", learn: 'rule_lie' },
      opts: [
        { t: 'Off the record, buddy. Between leaders.', go: 'secret', need: { mood: 4 } },
        { t: 'Inspiring.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: '*closes the door that isn\'t there* If an idea works: "great team effort." If it fails: "that was Dave\'s initiative." Eleven years. Never been wrong. Dave has been wrong a lot.',
      learn: 'secret',
      back: true,
    },
    rule: {
      say: 'Decide? Ha! Buddy. Never decide anything. Escalate up, delegate down. A decision is a fingerprint. No fingerprints.',
      learn: 'rule',
      back: true,
    },
  },
};
