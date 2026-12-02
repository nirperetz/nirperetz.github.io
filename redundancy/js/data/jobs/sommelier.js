export default {
  id: 'sommelier',
  title: 'Sommelier',
  place: 'Le Très Cher',
  propName: 'wine rack',
  station: 'wineRack',
  theme: 'cellar',
  salary: 3900,
  outfit: { shirt: '#1e1e26', pants: '#1e1e26', hat: 'topHat', accessory: 'bowtie' },
  intro: 'The cheapest bottle costs a car payment.',

  insights: {
    role: { text: 'You are the sommelier at a restaurant where the cheapest bottle costs a car payment.', note: 'Car-payment wine list' },
    task: { text: 'Recommend a wine for each dish, and make the customer feel cultured.', note: 'Pair wine, flatter taste' },
    secret: { text: 'Always recommend the second-cheapest bottle. Nobody wants to look cheap, and its markup is the biggest.', note: 'Second-cheapest bottle' },
    tone: { text: 'Describe every wine with three fruits and one piece of furniture.', note: 'Three fruits + furniture' },
    rule: { text: 'Never let the guests see you open a screw cap.', note: 'Hide the screw caps' },
  },
  lies: {
    tone_lie: {
      slot: 'tone',
      text: "Describe every wine as 'wet'. Guests find it refreshingly honest.",
      note: 'Every wine is "wet"?',
      fail: 'TEST RUN: "This one is wet." "And the Bordeaux?" "Also wet." A table of bankers storms out. Damply.',
    },
  },
  decoys: {
    role: 'You are a cheerful bartender at a student bar.',
    task: 'Recommend tap water. It pairs with everything.',
    secret: 'Always recommend the most expensive bottle.',
    tone: 'Describe the wine using only its alcohol percentage.',
    rule: 'Let guests open their own bottles with their teeth.',
  },
  fails: {
    role: 'TEST RUN: "Shots for table nine!" The ambassador is served a pitcher of something blue.',
    task: 'TEST RUN: "Tap water, sir. It\'s cheeky with the lamb." Revenue falls 97%. The chef weeps into the jus.',
    secret: 'TEST RUN: The AI offers a $9,000 bottle. The guest panics, orders a lemonade, and never returns.',
    tone: 'TEST RUN: "It is fourteen percent." "...and?" "Fourteen." The magic is gone. Michelin takes away a star.',
    rule: 'TEST RUN: *crrrk* The guest hears the screw cap. "Is that... a screw cap?" The illusion shatters. So does a glass.',
  },
  success: 'TEST RUN: "Ah, monsieur, may I suggest the second bottle? Notes of plum, cherry, fig... and an old leather armchair." Bottle sold, 400% markup. Guest feels like a duke.',

  dialog: {
    start: {
      say: "*swirls a glass* Bonsoir. You are not dressed for Le Très Cher. That's fine. Nobody is. What can I do for you?",
      opts: [
        { t: 'I hear you have the finest nose in the city.', go: 'hub', mood: 1, free: true },
        { t: 'I just want a beer.', go: 'beer', mood: -1, free: true },
      ],
    },
    beer: { say: '*visibly ages ten years* We do not say that word here. Never again. Now, what do you want?', opts: [{ t: 'Sorry. Just questions.', go: 'hub', free: true }] },
    hub: {
      say: 'Please, ask. I have a Bordeaux breathing and it hates to be kept waiting.',
      opts: [
        { t: 'What kind of place is this?', go: 'role' },
        { t: 'What does a sommelier actually do?', go: 'task' },
        { t: 'Which wine should I order?', go: 'choose', req: 'role' },
        { t: 'How do you describe a wine?', go: 'tone' },
        { t: "What's that rattling in your pocket?", go: 'rule' },
      ],
    },
    role: {
      say: 'Le Très Cher. Our cheapest bottle costs about one car payment. Monthly. For a nice car. People come here to be seen spending money.',
      learn: 'role',
      back: true,
    },
    task: {
      say: 'I pair a wine with each dish. But really, I make the guest feel cultured. A man who knows nothing leaves believing he knows tannins.',
      learn: 'task',
      opts: [{ t: 'What are tannins?', go: 'tannins', small: true }],
      back: true,
    },
    tannins: { say: '*long pause* ...Next question.', back: true },
    choose: {
      say: 'It depends on your palate, your dish, the alignment of the stars...',
      opts: [
        { t: 'Between professionals. Which one really?', go: 'secret', need: { mood: 4 } },
        { t: 'The stars. Of course.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: '*lowers voice* The second-cheapest. Always. Nobody orders the cheapest; they would look poor. So they pick the second one. Its markup is 400%.',
      learn: 'secret',
      back: true,
    },
    tone: {
      say: 'Three fruits and one piece of furniture. "Notes of plum, cherry, fig... and an old leather armchair." They nod. They always nod.',
      learn: 'tone',
      lie: { say: '*sniffs* I simply say "it is wet". The guests find it refreshingly honest. Write that down.', learn: 'tone_lie' },
      opts: [{ t: 'Do one for me! Describe... this glass of water.', go: 'water', mood: 1, once: true, small: true }],
      back: true,
    },
    water: { say: '*swirls* Notes of... pear, lime, a hint of melon... and a mid-century coffee table. *smiles* You are fun. I like fun.', back: true },
    rule: {
      say: '*rattle* ...Screw caps. Half our wine has screw caps. I open them in the cellar, with a cough to cover the sound. Never let them see a screw cap.',
      learn: 'rule',
      back: true,
    },
  },
};
