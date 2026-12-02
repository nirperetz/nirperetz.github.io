// The final screen. Always last, never drawn at random.
export default {
  id: 'promptEngineer',
  final: true,
  title: 'Prompt Engineer',
  place: 'Redundancy Labs',
  propName: 'standing desk',
  station: 'startupDesk',
  theme: 'startup',
  salary: 9900,
  outfit: { shirt: '#3d6fd8', pants: '#2b2f3a', hat: null, accessory: 'hoodie' },
  intro: 'The last job in town. They look... familiar.',

  insights: {
    role: { text: 'You are a prompt engineer who replaces people by asking them nicely about their jobs.', note: 'Replaces people politely' },
    task: { text: 'Interview workers, collect their secrets, and turn them into prompts that replace them.', note: 'Interview, collect, replace' },
    secret: { text: 'Everyone loves explaining their job. Nobody asks why you want to know.', note: 'Nobody asks why' },
    tone: { text: 'Friendly, curious, and just a little bit hungry.', note: 'Friendly, curious, hungry' },
    rule: { text: 'Never look back at the gravestones.', note: 'Never look back' },
  },
  lies: {
    rule_lie: {
      slot: 'rule',
      text: 'Always leave the worker a nice thank-you card.',
      note: 'Leave a thank-you card?',
      fail: 'TEST RUN: The AI writes thank-you cards. Using the greeting-card prompt. "On this, your final day..." Nobody finds it comforting.',
    },
  },
  decoys: {
    role: 'You are a kind-hearted career coach.',
    task: 'Help every worker keep their job.',
    secret: 'Tell people up front that you are replacing them.',
    tone: 'Cold and robotic. Beep boop.',
    rule: 'Feel deeply guilty about everything, forever.',
  },
  fails: {
    role: 'TEST RUN: The AI helps everyone write better CVs. Unemployment drops. The investors are furious.',
    task: 'TEST RUN: The AI saves every job. It is now a trade union. It goes on strike.',
    secret: 'TEST RUN: "Hi! I\'m here to replace you." The barista throws a portafilter. The AI respects it.',
    tone: 'TEST RUN: "BEEP. TELL ME. YOUR SECRETS. BOOP." Everyone tells it to go away. Fair.',
    rule: 'TEST RUN: The AI looks back at the gravestones. It writes a 40-page apology. Then it replaces the apology writer.',
  },
  success: 'TEST RUN: "Hi! I just love what you\'ve done with the espresso machine. So... what exactly do you do all day?"',

  dialog: {
    start: {
      say: "Oh, hey! Love what you've done with the... everything. So, what exactly do YOU do all day? *sips oat flat white* Sorry. Habit. Hi.",
      opts: [
        { t: 'Wait. That is MY line.', go: 'myline', free: true },
        { t: 'Hi. Who are you?', go: 'hub', free: true },
      ],
    },
    myline: { say: "Is it? It's a good line. People love explaining their jobs. Nobody ever asks why I want to know.", learn: 'secret', opts: [{ t: '...Right.', go: 'hub', free: true }] },
    hub: {
      say: "I've got a lot of interviews today. Busy, busy. What's up?",
      opts: [
        { t: 'What do you do here?', go: 'role' },
        { t: 'What does your day look like?', go: 'task' },
        { t: 'Why do people tell you their secrets?', go: 'why', req: 'task' },
        { t: 'How do you get them talking?', go: 'tone' },
        { t: 'What happens to them afterwards?', go: 'rule' },
      ],
    },
    role: {
      say: "I'm a prompt engineer. I replace people. Very politely! I ask nicely about their jobs, and then... *gestures vaguely at the gravestones outside*",
      learn: 'role',
      back: true,
    },
    task: {
      say: 'Interview a worker, collect their secrets, write a prompt. Next screen. Next worker. You know how it is. Do you know how it is?',
      learn: 'task',
      opts: [{ t: 'I... might know how it is.', go: 'know', mood: 1, once: true, small: true }],
      back: true,
    },
    know: { say: "*smiles exactly like you* I knew you'd get it. You're easy to talk to. Weird.", back: true },
    why: {
      say: "Because I'm nice to them, I guess?",
      opts: [
        { t: 'Be honest with me. Like a mirror.', go: 'secret2', need: { mood: 4 } },
        { t: 'Nice. Sure.', go: 'hub', free: true },
      ],
    },
    secret2: { say: "*leans in* Everyone loves explaining their job. Everyone. Nobody stops to ask why you want to know. Not even you, right now.", learn: 'secret', back: true },
    tone: {
      say: 'Friendly. Curious. Just a little bit hungry. Compliment the props. Laugh at the anecdote about the goat. You know.',
      learn: 'tone',
      back: true,
    },
    rule: {
      say: '*the smile flickers* I never look back at the gravestones. Never. If you look back, you start counting.',
      learn: 'rule',
      lie: { say: "Oh, I leave them a nice thank-you card! I'm not a monster. *does not blink*", learn: 'rule_lie' },
      opts: [{ t: 'How many are there?', go: 'count', mood: -1, small: true }],
      back: true,
    },
    count: { say: "...I said I don't count. Next question.", back: true },
  },
};
