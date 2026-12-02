// Content shared by every screen. Edit freely: no logic lives here.

export const NAMES = [
  'Gary', 'Doris', 'Ken', 'Priya', 'Bernard', 'Marisol', 'Yuki', 'Otto', 'Fatima', 'Dmitri',
  'Agnes', 'Tobias', 'Lupe', 'Reginald', 'Ingrid', 'Kwame', 'Shirley', 'Mauro', 'Hana', 'Clive',
  'Esther', 'Rajesh', 'Wanda', 'Nikolai', 'Beatriz', 'Gus', 'Mei', 'Sol', 'Ruth', 'Lars',
];

export const SKIN_TONES = ['#f2d0b4', '#e0ac69', '#c68642', '#8d5524', '#5c3a21', '#f5c9a0'];
export const HAIR_COLORS = ['#2b1d14', '#5a3825', '#a0522d', '#d6b370', '#9b9b9b', '#e8e2d0', '#1c1c24', '#b33d2e'];
export const HAIR_STYLES = ['short', 'long', 'bald', 'bun', 'curly', 'mohawk', 'slick'];

export const RIVALS = [
  { name: 'Chad', title: 'Growth Hacker', shirt: '#7aa4c9' },
  { name: 'Brenda', title: 'Efficiency Consultant', shirt: '#b0577e' },
  { name: 'Kyle', title: 'Unpaid Intern with a Laptop', shirt: '#6e9e5b' },
  { name: 'Tad', title: 'Thought Leader', shirt: '#c99a3c' },
  { name: 'Morgan', title: 'Disruption Evangelist', shirt: '#8a6bc4' },
  { name: 'Skyler', title: 'Podcast Host', shirt: '#d0704a' },
];

/** Always-available wrong answers for each prompt slot. Two are drawn per screen. */
export const GENERIC_DECOYS = {
  role: [
    'You are a helpful assistant.',
    'You are a 10x genius who is the best at literally everything.',
    'You are a large language model. Act like one.',
    'You are my friend.',
  ],
  task: [
    'Do the job. Do it good.',
    'Do whatever feels right in the moment.',
    'Maximize shareholder value.',
    'Be productive.',
  ],
  secret: [
    'There are no secrets. Just hard work.',
    'Follow your passion.',
    'Believe in yourself.',
    'Think outside the box.',
  ],
  tone: [
    'Be professional.',
    'Talk like a pirate, matey.',
    'Use as many emojis as possible.',
    'Write in ALL CAPS so people know you mean it.',
  ],
  rule: [
    'No rules. Be free.',
    'The customer is always right, even about this rule.',
    'Never say no.',
    'Apologize constantly.',
  ],
};

/** Nodes every worker shares. A job may override any of these by id. */
export const GENERIC_NODES = {
  again: {
    say: ['You again? What now?', 'Back so soon?', "Still here? I'm working, you know.", 'Yes? Make it quick.'],
  },
  g_compliment: {
    say: [
      'Oh! Nobody ever notices the {prop}. Thank you.',
      "You like it? I polish it every morning. Well. Most mornings.",
      'Finally, someone with taste.',
    ],
    back: true,
  },
  g_ai: {
    say: [
      "AI? Ha! A computer could never do what a {title} does. It takes a human touch.",
      "I read an article about that once. Then I went back to work. Nobody's coming for the {title}.",
      "My nephew says it'll take everyone's job. My nephew also eats glue.",
      "They tried a robot here once. It caught fire. We still talk about it at parties.",
    ],
    back: true,
  },
  g_insult: {
    say: ['Excuse me?!', 'Wow. Okay. Wow.', "I'm going to pretend I didn't hear that.", 'Do you talk to everyone like that?'],
    back: true,
  },
  kick: {
    say: "That's it. I'm not talking to you anymore. Get out of my {place}!",
    opts: [{ t: '(Slink away)', go: 'exit', free: true }],
  },
  ignore: {
    say: '{name} pointedly ignores you. You still have your notes, at least.',
    opts: [
      { t: '(Open prompt notebook)', go: 'compose', free: true },
      { t: '(Leave)', go: 'exit', free: true },
    ],
  },
};

/** Appended to every worker's 'hub' node. */
export const GENERIC_HUB_OPTIONS = [
  { t: "I love what you've done with the {prop}.", go: 'g_compliment', mood: 1, once: true, small: true },
  { t: 'Ever worried about being replaced by AI?', go: 'g_ai', once: true, small: true },
  { t: 'Honestly, a toaster could do your job.', go: 'g_insult', mood: -2, small: true },
  { t: '(Open prompt notebook)', go: 'compose', free: true },
  { t: "I'll let you get back to work.", go: 'exit', free: true },
];
