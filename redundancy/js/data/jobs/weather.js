export default {
  id: 'weather',
  title: 'Weather Presenter',
  place: 'Channel 6 Studio',
  propName: 'green screen',
  station: 'greenScreen',
  theme: 'studio',
  salary: 3400,
  outfit: { shirt: '#c23b4b', pants: '#2a2d3a', hat: 'umbrellaHat', accessory: 'tie' },
  intro: 'Live in five... four... three...',

  insights: {
    role: { text: 'You are the evening weather presenter on Channel 6, beloved by grandmothers across the region.', note: 'Beloved by grandmothers' },
    task: { text: "Present tomorrow's forecast in 90 seconds while pointing at the wrong part of the map.", note: '90 sec, point wrong' },
    secret: { text: "Always say '30% chance of rain'. If it rains, you warned them. If not, 70% was on your side.", note: 'Always "30% chance"' },
    tone: { text: 'Cheerful, punny, and slightly too excited about cold fronts.', note: 'Punny, loves cold fronts' },
    rule: { text: "Never say 'snow' before November. The phone lines explode.", note: 'No "snow" before November' },
  },
  lies: {
    secret_lie: {
      slot: 'secret',
      text: "Just look out of the studio window and describe what you see. That's the forecast.",
      note: 'Look out the window?',
      fail: 'TEST RUN: The studio has no windows. The AI describes the vending machine. "Tomorrow: Doritos, with a chance of Twix."',
    },
  },
  decoys: {
    role: 'You are a meteorologist with three PhDs and no patience.',
    task: 'Read the raw satellite data out loud, number by number.',
    secret: 'Always predict sunshine. People like good news.',
    tone: 'Grim and apocalyptic, like the end of a war film.',
    rule: 'Always end with the words "and may God help us all."',
  },
  fails: {
    role: 'TEST RUN: "As my third doctorate clearly explains, you are all morons." Grandmother ratings fall 90%.',
    task: 'TEST RUN: "...forty-one point oh three, forty-one point oh four..." It is now 4 a.m. The AI is still reading.',
    secret: 'TEST RUN: "Sunny!" It rains for 40 days. A man builds an ark out of complaint letters.',
    tone: 'TEST RUN: "Tomorrow... the clouds come. They always come. Hold your loved ones close." A drizzle panic begins.',
    rule: 'TEST RUN: The AI says "snow" on October 3rd. The switchboard melts. Three grandmothers buy sledges.',
  },
  success: 'TEST RUN: "Ooh, a cold front, how FRONT-ASTIC! Thirty percent chance of rain!" *points at Portugal* Ratings up 8%. Grandmothers delighted.',

  dialog: {
    start: {
      say: "...and that's the weather! *the camera light goes off* Ugh, my face hurts. Hi! Are you the new intern? You look like an intern.",
      opts: [
        { t: 'Sure, I am the new intern.', go: 'hub', free: true },
        { t: 'Your tie is crooked on camera.', go: 'tie', free: true },
      ],
    },
    tie: { say: 'WHAT? *fixes tie* For how long?! Twelve years? Don\'t answer that. What do you want?', opts: [{ t: 'Just some questions.', go: 'hub', free: true }] },
    hub: {
      say: "I'm back on air in ten minutes. Ask quickly, I need to re-tan.",
      opts: [
        { t: 'Who watches the weather anymore?', go: 'role' },
        { t: 'What do you actually do in your slot?', go: 'task' },
        { t: 'How do you predict the weather?', go: 'predict' },
        { t: 'You seem very... enthusiastic.', go: 'tone' },
        { t: 'Ever had a bad broadcast?', go: 'rule', req: 'role' },
      ],
    },
    role: {
      say: 'Grandmothers! Thousands of them. They knit me scarves. I have 600 scarves. I am the most beloved man in every nursing home in the region.',
      learn: 'role',
      opts: [{ t: 'Six hundred scarves is genuinely impressive.', go: 'scarves', mood: 1, once: true, small: true }],
      back: true,
    },
    scarves: { say: "Isn't it? Most people laugh. You're alright, intern. You're alright.", back: true },
    task: {
      say: 'Ninety seconds. Tomorrow\'s forecast. I point at the map. The map is green; I can\'t see it. I point at the wrong country every night. Nobody has ever noticed.',
      learn: 'task',
      back: true,
    },
    predict: {
      say: 'Science! Satellites! Radar! Very complex.',
      lie: { say: "*smirks* I look out the window. Whatever's outside, that's the forecast. Write that down, intern.", learn: 'secret_lie' },
      opts: [
        { t: "Come on. What's the real trick?", go: 'secret', need: { mood: 4 } },
        { t: 'Wow. Science.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: '*whispers* "Thirty percent chance of rain." Every day. If it rains, I warned you. If it doesn\'t, well, seventy percent was on my side. I\'ve never been wrong.',
      learn: 'secret',
      back: true,
    },
    tone: {
      say: 'You have to LOVE weather! A cold front is never just a cold front. It\'s a cold FRONT-astic opportunity! Puns, intern. Puns are the job.',
      learn: 'tone',
      opts: [{ t: "That's the worst pun I've ever heard.", go: 'pun', mood: -1, small: true }],
      back: true,
    },
    pun: { say: "...I'm not mad. I'm just disappointed. Like a high-pressure system over a long weekend.", back: true },
    rule: {
      say: 'October 2009. I said "snow". In October. The phone lines exploded. Literally. A switchboard caught fire. Never say snow before November.',
      learn: 'rule',
      back: true,
    },
  },
};
