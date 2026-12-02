export default {
  id: 'poet',
  title: 'Greeting Card Poet',
  place: 'Heartfelt Cards Ltd.',
  propName: 'quill',
  station: 'writingDesk',
  theme: 'cardshop',
  salary: 1800,
  outfit: { shirt: '#8a4f7d', pants: '#3b3346', hat: 'beret', accessory: 'scarf' },
  intro: 'Forty thousand cards. Zero feelings.',

  insights: {
    role: { text: 'You are a greeting card poet who has written 40,000 cards and has felt nothing since card 12,000.', note: '40,000 cards, numb' },
    task: { text: 'Write a four-line rhyming verse for any occasion, from births to divorces to retirement of a goldfish.', note: 'Four lines, any occasion' },
    secret: { text: "When stuck, end the line on 'day'. Birthday, special day, every day. Everything rhymes with 'day'.", note: 'Everything rhymes with "day"' },
    tone: { text: 'Sincere enough to make an aunt cry, vague enough to fit absolutely anyone.', note: 'Aunt-crying vagueness' },
    rule: { text: 'Never mention age, weight, or the ex.', note: 'No age, weight or ex' },
  },
  lies: {
    secret_lie: {
      slot: 'secret',
      text: "Rhyme 'orange' with 'door hinge'. It works every time.",
      note: 'Orange / door hinge?',
      fail: 'TEST RUN: "Happy birthday, sweet as an orange / I love you like I love a door hinge." The card is returned. By the door hinge.',
    },
  },
  decoys: {
    role: 'You are Shakespeare, but angrier.',
    task: 'Write a 900-line epic for every occasion.',
    secret: 'Free verse only. Rhyming is for cowards.',
    tone: 'Brutally honest, like a tax audit.',
    rule: 'Always include a fun fact about sharks.',
  },
  fails: {
    role: 'TEST RUN: "Shall I compare thee to a— NO. I SHALL NOT." The AI throws a quill at the card printer.',
    task: 'TEST RUN: The baby-shower card is 900 lines long. The baby is in college before it is finished.',
    secret: 'TEST RUN: The AI is stuck on "anniversary". It has been rhyming for six hours. Nothing rhymes with anniversary.',
    tone: 'TEST RUN: "Happy birthday. Statistically, you have fewer of these left than before." Grandma is fine. Mostly.',
    rule: 'TEST RUN: "Congrats on 60 years! You don\'t look a day over 59 (and a little heavier than your ex)."',
  },
  success: 'TEST RUN: "On this, your very special day / we wanted just to stop and say / you\'re loved in each and every way / so have a truly wondrous day." Aunt in tears. 4,000 cards printed.',

  dialog: {
    start: {
      say: '*sighs* "Roses are red..." no. "Violets are..." no. Hm? Oh. A visitor. How... poignant.',
      opts: [
        { t: 'I am a great admirer of the greeting card.', go: 'hub', mood: 1, free: true },
        { t: 'You write the stuff inside cards? Nobody reads that.', go: 'hub', mood: -1, free: true },
      ],
    },
    hub: {
      say: 'Speak, stranger. My muse is on a cigarette break.',
      opts: [
        { t: 'How long have you been doing this?', go: 'role' },
        { t: 'What does a card poem need?', go: 'task' },
        { t: 'What if you run out of rhymes?', go: 'stuck', req: 'task' },
        { t: 'How do you make people cry?', go: 'tone' },
        { t: 'Anything you never write?', go: 'rule' },
      ],
    },
    role: {
      say: "Forty thousand cards. I used to weep at each one. Then, around card twelve thousand, I simply... stopped feeling. It's very freeing.",
      learn: 'role',
      opts: [{ t: 'What was card twelve thousand?', go: 'card12k', small: true }],
      back: true,
    },
    card12k: { say: '"Sorry your hamster exploded." Long story. A microwave was involved. I don\'t want to talk about it.', back: true },
    task: {
      say: 'Four lines. Must rhyme. Any occasion. Births, weddings, divorces. Last week: "Sorry about your goldfish\'s retirement."',
      learn: 'task',
      opts: [{ t: 'Goldfish retire?', go: 'goldfish', small: true }],
      back: true,
    },
    goldfish: { say: "They go to a farm. A very wet farm. Don't ask questions you don't want answered.", back: true },
    stuck: {
      say: 'Run out of rhymes? Never. I simply... manage.',
      lie: { say: 'Oh, I have a trick. Rhyme "orange" with "door hinge." It works every time. *smirks*', learn: 'secret_lie' },
      opts: [
        { t: 'Please, teach me your ways, master.', go: 'secret', need: { mood: 4 } },
        { t: 'Okay, keep your secrets.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: "*whispers* End on 'day'. Birthday. Special day. Every day. Wedding day. Funeral... day. Everything rhymes with day, my child.",
      learn: 'secret',
      back: true,
    },
    tone: {
      say: 'Sincere enough to make an aunt cry. Vague enough that it fits anyone. "You mean so much." Who? Doesn\'t matter. It works.',
      learn: 'tone',
      opts: [{ t: 'That is beautiful, in a horrifying way.', go: 'beautiful', mood: 1, once: true, small: true }],
      back: true,
    },
    beautiful: { say: 'Horror and beauty, my friend. Two sides of the same card. Ooh, I should write that down.', back: true },
    rule: {
      say: 'Never mention age. Never mention weight. And never, ever mention the ex. I lost a client over "Happy wedding, she was worse anyway."',
      learn: 'rule',
      back: true,
    },
  },
};
