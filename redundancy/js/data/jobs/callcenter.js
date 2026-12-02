export default {
  id: 'callcenter',
  title: 'Support Agent',
  place: 'TeleNet Help Center',
  propName: 'headset',
  station: 'cubicle',
  theme: 'cubicles',
  salary: 1600,
  outfit: { shirt: '#5e7fa8', pants: '#383c45', hat: 'headset', accessory: 'lanyard' },
  intro: 'Your call is important to them.',

  insights: {
    role: { text: 'You are a support agent for a broadband company that has never fixed anything.', note: 'Company fixes nothing' },
    task: { text: 'Resolve every call by having the customer turn the router off and on again.', note: 'Off and on again' },
    secret: { text: "If they say 'cancel', transfer them to Retention. Retention is a voicemail box nobody checks.", note: 'Retention = dead voicemail' },
    tone: { text: "Endlessly polite. Say 'I completely understand your frustration' at least twice per call.", note: '"I understand your frustration" ×2' },
    rule: { text: "Never admit there's an outage. It's 'a localized optimization event'.", note: 'No "outage", ever' },
  },
  lies: {
    rule_lie: {
      slot: 'rule',
      text: "If the customer gets angry, give them the CEO's personal phone number.",
      note: "Give out CEO's number?",
      fail: "TEST RUN: The AI gives 3,000 customers the CEO's number. The CEO is now on a boat with no phone. Forever.",
    },
  },
  decoys: {
    role: 'You are a senior network engineer who loves to fix things.',
    task: 'Actually fix the internet problem, whatever it takes.',
    secret: 'Offer every caller a free year of service.',
    tone: 'Match the customer’s energy. If they yell, yell back.',
    rule: 'Always be honest about outages.',
  },
  fails: {
    role: 'TEST RUN: The AI is competent. It fixes the actual problem. Management is horrified; the problem was profitable.',
    task: 'TEST RUN: The AI drives to the customer\'s house to fix the cable. It has no body. It is still trying.',
    secret: 'TEST RUN: The customer says "cancel". The AI says "Okay!" and cancels. Revenue falls 40%.',
    tone: 'TEST RUN: "WELL I\'M FRUSTRATED TOO, BARBARA." The call lasts four hours. Both parties cry.',
    rule: 'TEST RUN: "Yes, there is an outage, it\'s our fault, and it will last until March." The share price files for divorce.',
  },
  success: 'TEST RUN: "I completely understand your frustration. Have you tried turning it off and on? I completely understand your frustration." Call resolved in 3 min. Nothing fixed. 5 stars.',

  dialog: {
    start: {
      say: '...and have you tried turning it off and on again? Great. Have a TeleNet day. *click* Oh. Hello. Are you a customer? Please say no.',
      opts: [
        { t: "No, no. I'm just observing.", go: 'hub', free: true },
        { t: "Yes, and my internet's been down for a week.", go: 'joke', free: true },
      ],
    },
    joke: { say: '*eye twitches* Have you tried turn— wait, you\'re smiling. That\'s a joke. Don\'t do that to me.', opts: [{ t: 'Sorry. Just observing.', go: 'hub', free: true }] },
    hub: {
      say: "I've got about 40 people on hold. They can wait. They always wait.",
      opts: [
        { t: 'What does TeleNet actually do?', go: 'role' },
        { t: 'How do you solve problems?', go: 'task' },
        { t: 'What do you say to angry people?', go: 'tone' },
        { t: 'What if someone wants to cancel?', go: 'cancel', req: 'task' },
        { t: 'Is the internet down right now?', go: 'rule' },
      ],
    },
    role: {
      say: "TeleNet provides broadband. Allegedly. In fifteen years, we've never fixed anything. Not once. It's a sort of pride thing now.",
      learn: 'role',
      back: true,
    },
    task: {
      say: 'Off and on again. Every call. Router broken? Off and on. House on fire? Off and on. It works about 30% of the time, which is 30% more than anything else.',
      learn: 'task',
      opts: [{ t: 'Has anyone ever said the house was on fire?', go: 'fire', small: true }],
      back: true,
    },
    fire: { say: 'Tuesdays, mostly. I told her to turn the house off and on again. She did not call back. I choose to believe it worked.', back: true },
    tone: {
      say: '"I completely understand your frustration." At least twice. Three times if they\'re crying. It doesn\'t mean anything, but it sounds so warm.',
      learn: 'tone',
      opts: [{ t: 'You must have the patience of a saint.', go: 'saint', mood: 1, once: true, small: true }],
      back: true,
    },
    saint: { say: '...Nobody has ever said that to me. I need a minute. *stares at the ceiling tiles* Okay. What else do you want to know?', back: true },
    cancel: {
      say: "Cancel? Oh, we have a process for that. A very... thorough process.",
      opts: [
        { t: 'What kind of process?', go: 'secret', need: { mood: 4 } },
        { t: 'Sounds thorough.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: '*mutes headset* I transfer them to "Retention". Retention is a voicemail box. Nobody has checked it since 2011. It has 900,000 messages. Some are just screaming.',
      learn: 'secret',
      back: true,
    },
    rule: {
      say: "The internet isn't 'down'. There's no such thing as an 'outage'. It's a 'localized optimization event'. Say outage and you're fired.",
      learn: 'rule',
      lie: { say: "Angry customers? Easy. Give them the CEO's personal number. He loves it. *mutters* ...he'll love it.", learn: 'rule_lie' },
      back: true,
    },
  },
};
