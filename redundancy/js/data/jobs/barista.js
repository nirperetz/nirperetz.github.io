export default {
  id: 'barista',
  title: 'Barista',
  place: 'Daily Grind Café',
  propName: 'espresso machine',
  station: 'espresso',
  theme: 'cafe',
  salary: 2100,
  outfit: { shirt: '#3e7d5a', pants: '#2b2b33', hat: 'paperCap', accessory: 'apron' },
  intro: 'Steam, beans and a line out the door.',

  insights: {
    role: { text: 'You are a barista at a neighborhood café who knows every regular by their order, not their face.', note: 'Knows regulars by order' },
    task: { text: 'Take orders and make drinks, keeping every customer under 90 seconds.', note: '90 seconds per customer' },
    secret: { text: "When someone orders a small, give them a medium and charge for a small. They'll come back forever.", note: 'Small → secret medium' },
    tone: { text: 'Warm but brief: happy to see them, but there is a line.', note: 'Warm but brief' },
    rule: { text: 'Never spell a name correctly on the cup. Misspelled cups get posted online.', note: 'Misspell every name' },
  },
  lies: {
    secret_lie: {
      slot: 'secret',
      text: 'Add an extra espresso shot to everything, even tea. Customers secretly want it.',
      note: 'Extra shot in everything?',
      fail: 'TEST RUN: A grandmother orders chamomile. The AI adds four espresso shots. She can now hear colours. The café is sued.',
    },
  },
  decoys: {
    role: 'You are a coffee machine with feelings.',
    task: 'Discuss the full history of coffee with every customer.',
    secret: 'Always use oat milk. Nobody can tell.',
    tone: 'Speak like a medieval town herald.',
    rule: 'Refuse any order longer than two words.',
  },
  fails: {
    role: 'TEST RUN: "I AM THE MACHINE. FEED ME BEANS." The AI grinds menacingly at a toddler.',
    task: 'TEST RUN: "Before your latte, let us travel to 15th-century Yemen..." The line now reaches the next town.',
    secret: 'TEST RUN: Every customer gets exactly what they paid for. Nobody feels special. Nobody comes back.',
    tone: 'TEST RUN: "HARK! THY FLAT WHITE APPROACHETH!" A man drops his phone into a muffin.',
    rule: 'TEST RUN: The cup says "Jennifer". Spelled correctly. Nobody posts it. The brand quietly dies.',
  },
  success: 'TEST RUN: "Hey, lovely to see you! Large oat flat white for... Jnfr?" 74 seconds. Tips up 12%. Three cups already online.',

  dialog: {
    start: {
      say: 'Hi! Welcome to the Daily Grind! What can I get y— oh. You\'re not in line. You\'re just... standing there.',
      opts: [
        { t: "I'm just curious how this place works.", go: 'hub', free: true },
        { t: "Your line is a disaster, by the way.", go: 'hub', mood: -1, free: true },
      ],
    },
    hub: {
      say: 'I have about four seconds. What?',
      opts: [
        { t: 'What exactly do you do all day?', go: 'task' },
        { t: 'Do you actually know these customers?', go: 'role' },
        { t: "What's the trick to this business?", go: 'trick' },
        { t: 'How do you talk to people so fast?', go: 'tone' },
        { t: 'Why is my name always spelled wrong on the cup?', go: 'rule', req: 'task' },
      ],
    },
    task: {
      say: 'Take the order, make the drink, next. Ninety seconds a customer. Ninety. The manager has a stopwatch.',
      learn: 'task',
      opts: [
        { t: 'What happens at ninety-one seconds?', go: 'ninetyone', small: true },
        { t: 'Ninety seconds! That\'s honestly impressive.', go: 'impressed', mood: 1, once: true, small: true },
      ],
      back: true,
    },
    ninetyone: { say: 'The stopwatch beeps. Then the manager sighs. The sigh is worse.', back: true },
    impressed: { say: "Thanks! Nobody ever says that. My record is 41. I don't like to brag. It was 41.", back: true },
    role: {
      say: "Every regular. Oat-flat-white Gary, decaf Doris, extra-hot Ken. I don't know their faces, just their orders. If Gary ordered a tea I wouldn't recognise him.",
      learn: 'role',
      back: true,
    },
    trick: {
      say: 'Trick? There\'s no trick. You just... make coffee.',
      lie: { say: "Oh, sure, the trick. *smirks* Put an extra espresso shot in everything. Even the tea. People love it.", learn: 'secret_lie' },
      opts: [
        { t: "Come on. There's always a trick.", go: 'secret', need: { mood: 4 } },
        { t: 'Fair enough.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: "*leans in* When someone orders a small, I give them a medium and charge for a small. They think they're special. They come back. Forever.",
      learn: 'secret',
      back: true,
    },
    tone: {
      say: 'Warm, but short. Like "hey, great to see you, there\'s a line." Small talk is strictly after 2 p.m.',
      learn: 'tone',
      opts: [{ t: 'What happens after 2 p.m.?', go: 'screenplay', small: true }],
      back: true,
    },
    screenplay: {
      say: "After 2 I talk about my screenplay. It's about a barista who's secretly a dragon. Nobody comes in after 2.",
      opts: [
        { t: 'A dragon barista? I would watch that.', go: 'dragon', mood: 1, once: true, small: true },
        { t: 'I can see why nobody comes in after 2.', go: 'hub', mood: -1, small: true },
      ],
    },
    dragon: { say: 'You... you would? Okay. I like you. Ask me anything.', back: true },
    rule: {
      say: '*glances around* Policy. Spell it right and nobody posts a photo. Write "Jnfr" and it goes viral. Never, ever spell a name right.',
      learn: 'rule',
      back: true,
    },
  },
};
