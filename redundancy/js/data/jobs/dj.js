export default {
  id: 'dj',
  title: 'Late-Night DJ',
  place: 'Love FM 98.7',
  propName: 'microphone',
  station: 'djBooth',
  theme: 'radio',
  salary: 2600,
  outfit: { shirt: '#b0306a', pants: '#2a2035', hat: 'headphones', accessory: 'chain' },
  intro: 'On air from 1 to 5 a.m.',

  insights: {
    role: { text: "You are 'Smooth' Rick, the overnight DJ on Love FM 98.7.", note: '"Smooth" Rick, overnights' },
    task: { text: 'Play love songs and read dedications from lonely callers between 1 and 5 a.m.', note: 'Love songs + dedications' },
    secret: { text: 'Write half of the dedications yourself. Nobody calls at 4 a.m.', note: 'Fake the 4 a.m. dedications' },
    tone: { text: "A low, velvety voice, like you're whispering into a jar of honey.", note: 'Whispering into honey' },
    rule: { text: 'Never play the same breakup song twice in one night. Someone out there is driving.', note: 'No repeat breakup songs' },
  },
  lies: {
    tone_lie: {
      slot: 'tone',
      text: 'Shout everything. Night listeners are mostly asleep and need waking up.',
      note: 'Shout everything?',
      fail: 'TEST RUN: "THIS ONE\'S FOR BRENDA, WHO MISSES HER EX!!!" Brenda drives into a hedge. The hedge is fine.',
    },
  },
  decoys: {
    role: 'You are a breakfast-show host with a kazoo.',
    task: 'Play heavy metal and read the traffic report.',
    secret: 'Read real dedications only. Silence is honest.',
    tone: 'Fast and peppy, like a car-dealership advert.',
    rule: 'Play the saddest breakup song on a loop.',
  },
  fails: {
    role: 'TEST RUN: "GOOOOD MORNING!" It is 3 a.m. Forty insomniacs throw their radios into the sea.',
    task: 'TEST RUN: Double-kick drums at 3 a.m. A lonely trucker accidentally becomes a metalhead. His wife is concerned.',
    secret: 'TEST RUN: No calls at 4 a.m. The AI reads nothing. 97 minutes of silence. The station is reported missing.',
    tone: 'TEST RUN: "LOVE SONGS! LOVE SONGS! ZERO PERCENT FINANCE ON LOVE SONGS!" Listeners switch to static.',
    rule: 'TEST RUN: The same breakup song plays 11 times. A man parks on a bridge and calls his mum. He\'s okay. The ratings aren\'t.',
  },
  success: 'TEST RUN: "*whispers* This one goes out to Sandra... from a mystery admirer..." (the AI wrote it) Listeners up 20%. Three marriages saved.',

  dialog: {
    start: {
      say: "*into mic, velvety* ...and that was 'Love Is A Toaster'. Stay with me, night owls. *mic off, normal voice* Oh, hey. Who let you in? It's 3 a.m.",
      opts: [
        { t: "I'm a huge fan of the show.", go: 'fan', free: true },
        { t: 'The door was open.', go: 'hub', free: true },
      ],
    },
    fan: { say: '*clutches chest* A fan. A real one. Physically here. I thought you were all a rumour. Ask me anything.', opts: [{ t: 'Okay!', go: 'hub', mood: 1, free: true }] },
    hub: {
      say: 'I\'ve got four minutes of power ballad. Shoot.',
      opts: [
        { t: 'Who are you on air?', go: 'role' },
        { t: 'What is the show about?', go: 'task' },
        { t: 'Do lots of people call in?', go: 'calls', req: 'task' },
        { t: 'How do you do that voice?', go: 'tone' },
        { t: 'Ever regret a song choice?', go: 'rule' },
      ],
    },
    role: {
      say: '"Smooth" Rick, Love FM 98.7, one till five. My real name is Gerald. Nobody wants to be serenaded by a Gerald.',
      learn: 'role',
      back: true,
    },
    task: {
      say: 'Love songs and dedications. "This one\'s for Sandra, from someone who still thinks about the lasagne." Lonely hearts, one to five.',
      learn: 'task',
      back: true,
    },
    calls: {
      say: 'Oh, the lines are always busy. Always.',
      opts: [
        { t: "It's 3 a.m., Rick. Are they really?", go: 'secret', need: { mood: 4 } },
        { t: 'Popular show.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: "*sighs* Nobody calls after 4. Nobody. So I write them. \"To Linda, from a stranger at the bus stop.\" There is no Linda. Sometimes I cry a bit, they're quite good.",
      learn: 'secret',
      back: true,
    },
    tone: {
      say: '*leans into mic, off air* Low. Slow. Like you\'re whispering into a jar of honey. *normal voice* Gets my throat dry, mind you.',
      learn: 'tone',
      lie: { say: 'The voice? Ha. No. Shout everything. Night listeners are half asleep. Wake them UP. *smirks*', learn: 'tone_lie' },
      opts: [{ t: 'That gave me actual chills.', go: 'chills', mood: 1, once: true, small: true }],
      back: true,
    },
    chills: { say: "Twenty-two years and it still works. *wipes tear* Thanks, kid.", back: true },
    rule: {
      say: "Never the same breakup song twice in one night. Someone's out there driving on the motorway at 3 a.m. Twice could send them into a field.",
      learn: 'rule',
      back: true,
    },
  },
};
