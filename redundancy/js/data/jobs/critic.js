export default {
  id: 'critic',
  title: 'Art Critic',
  place: 'Gallery Blanc',
  propName: 'reading glasses',
  station: 'easel',
  theme: 'gallery',
  salary: 2900,
  outfit: { shirt: '#262626', pants: '#262626', hat: 'beret', accessory: 'scarf' },
  intro: 'A gallery opening. Free wine. Strong opinions.',

  insights: {
    role: { text: 'You are an art critic for a magazine whose readers own more art than books.', note: 'Readers own art, not books' },
    task: { text: 'Review gallery openings in 300 words, after two glasses of the free wine.', note: '300 words, 2 glasses' },
    secret: { text: "If you don't understand a piece, call it 'challenging'. If you hate it, call it 'important'.", note: '"Challenging" / "important"' },
    tone: { text: "Use words nobody can check, like 'liminal', 'interrogates', and 'post-something'.", note: 'Liminal, interrogates, post-' },
    rule: { text: 'Never review a show before visiting the buffet.', note: 'Buffet first, always' },
  },
  lies: {
    secret_lie: {
      slot: 'secret',
      text: 'Rate every artwork by how many colours it has. More colours, more stars.',
      note: 'More colours = more stars?',
      fail: 'TEST RUN: A plain white canvas gets zero stars. It was by the gallery owner. The AI is banned from every gallery in the city.',
    },
  },
  decoys: {
    role: 'You are an excited child at a museum.',
    task: 'Rate each artwork from 1 to 10 in a spreadsheet.',
    secret: 'Say exactly what you think, in plain words.',
    tone: 'Simple words, short sentences, like a road sign.',
    rule: 'Never eat or drink at openings.',
  },
  fails: {
    role: 'TEST RUN: "IT\'S A DOG! A BLUE DOG!" Accurate, but the magazine requested 300 words, not 300 exclamation marks.',
    task: 'TEST RUN: The review is a spreadsheet. Column B: "Is it nice? Y/N". The editor resigns into a sculpture.',
    secret: 'TEST RUN: "I don\'t get it and I hate it." The artist sues. The artist is the editor\'s husband.',
    tone: 'TEST RUN: "Picture. Big. Red." The magazine\'s readers are confused by how clear it is. Subscriptions fall.',
    rule: 'TEST RUN: Hungry and sober, the AI writes a brutally honest review. Three galleries close. It wins an award. Nobody is happy.',
  },
  success: 'TEST RUN: "The work interrogates the liminal space between post-object and pre-lunch. Challenging. Important." Read by 40,000. Understood by none. Perfect.',

  dialog: {
    start: {
      say: '*squints at a painting of a single dot* Hm. Hmmmm. *notices you* Are you the artist? You have the haunted eyes of an artist.',
      opts: [
        { t: "No, but I'd love your take on this piece.", go: 'hub', mood: 1, free: true },
        { t: "It's a dot.", go: 'dot', free: true },
      ],
    },
    dot: { say: '"A dot." *writes it down* Brutal. Minimalist. I may steal that. What do you want?', opts: [{ t: 'Just some questions.', go: 'hub', free: true }] },
    hub: {
      say: 'Ask, darling. Quickly, before the canapés run out.',
      opts: [
        { t: 'Who reads your reviews?', go: 'role' },
        { t: 'What does a review need?', go: 'task' },
        { t: 'What do you do when you hate a piece?', go: 'hate', req: 'task' },
        { t: 'How do you sound so smart?', go: 'tone' },
        { t: 'Why are your pockets full of cheese?', go: 'rule' },
      ],
    },
    role: {
      say: 'My readers own more art than books. Sometimes their art is made of books. They don\'t read me, darling. They own me. On a coffee table.',
      learn: 'role',
      back: true,
    },
    task: {
      say: 'Three hundred words per opening. After two glasses of the free wine. One glass: too harsh. Three: I proposed to a sculpture once.',
      learn: 'task',
      opts: [{ t: 'What did the sculpture say?', go: 'sculpture', small: true }],
      back: true,
    },
    sculpture: { say: 'It said nothing, darling. It was very... post-verbal. We\'re still seeing each other.', back: true },
    hate: {
      say: 'Hate? I don\'t hate. I... contextualise.',
      lie: { say: 'Easy. Count the colours. More colours, more stars. Science, darling.', learn: 'secret_lie' },
      opts: [
        { t: "Come on. Critic to critic.", go: 'secret', need: { mood: 4 } },
        { t: 'Contextualise. Got it.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: '*whispers* Don\'t understand it? "Challenging." Hate it? "Important." Nobody can argue with important. I called a parking ticket "important" once and it\'s in the Tate now.',
      learn: 'secret',
      back: true,
    },
    tone: {
      say: 'Words nobody can check, darling. "Liminal." "Interrogates." "Post-anything." The work "interrogates the liminal post-self." Means nothing. Unfalsifiable.',
      learn: 'tone',
      opts: [{ t: 'That sentence was genuinely beautiful.', go: 'beautiful', mood: 1, once: true, small: true }],
      back: true,
    },
    beautiful: { say: 'I know. *dabs eye with a napkin full of cheese* Thank you. You may call me darling, too.', back: true },
    rule: {
      say: '*crumbs fall* Buffet first. Always. Never review a show on an empty stomach. Hungry critics are honest critics, and honesty closes galleries.',
      learn: 'rule',
      back: true,
    },
  },
};
