export default {
  id: 'fortune',
  title: 'Fortune Teller',
  place: 'Boardwalk Mystic Tent',
  propName: 'crystal ball',
  station: 'crystalBall',
  theme: 'tent',
  salary: 1500,
  outfit: { shirt: '#6a2c8a', pants: '#3a1f4a', hat: 'turban', accessory: 'scarf' },
  intro: 'The spirits accept cash and cards.',

  insights: {
    role: { text: 'You are Madame Zelda, boardwalk fortune teller, with a crystal ball from a garden center.', note: 'Garden-center crystal ball' },
    task: { text: "Tell each customer's future in a way that makes them pay for a second reading.", note: 'Sell the second reading' },
    secret: { text: "Everyone has a 'J' in their life. Say 'I see a J...'. Everyone has a J.", note: '"I see a J..."' },
    tone: { text: 'Mysterious and slow, with dramatic pauses, and an accent of no known origin.', note: 'Slow, pauses, vague accent' },
    rule: { text: 'Never predict anything that can be checked before Friday.', note: 'Nothing checkable before Friday' },
  },
  lies: {
    secret_lie: {
      slot: 'secret',
      text: 'Tell every customer the exact date of their death. They love precision.',
      note: 'Exact death dates?',
      fail: 'TEST RUN: "You will die on Tuesday at 4:12." The customer does not return. Nobody returns. The pier is empty.',
    },
  },
  decoys: {
    role: 'You are a licensed statistician with no imagination.',
    task: 'Answer each customer in one honest sentence, then send them home.',
    secret: 'Use real astrology, carefully calculated.',
    tone: 'Fast and chirpy, like a cereal advert.',
    rule: 'Always give lottery numbers.',
  },
  fails: {
    role: 'TEST RUN: "Based on actuarial data, you will probably be fine." Nobody pays $20 for "probably fine".',
    task: 'TEST RUN: "Your future is average. Bye!" One sale. No second reading. The tent folds. Literally.',
    secret: 'TEST RUN: Real astrology takes 9 hours per reading and the AI starts a religion. Two customers per week.',
    tone: 'TEST RUN: "YOUR FUTURE IS GREAT! LOVE IT! NEXT!" The mystery is gone. So are the customers.',
    rule: 'TEST RUN: The AI gives out lottery numbers. They don\'t win. The pier now has an angry mob with torches.',
  },
  success: 'TEST RUN: "I see... a J..." *pause* "...and great change... after Friday..." "Oh my god, Jeremy!" Second reading sold. 91% repeat customers.',

  dialog: {
    start: {
      say: 'Ahhh... I sensed you would come. *checks phone* I sensed it about a minute ago, when you walked past the window.',
      opts: [
        { t: "Wow. You're really psychic.", go: 'hub', mood: 1, free: true },
        { t: 'Everyone walks past the window.', go: 'hub', free: true },
      ],
    },
    hub: {
      say: 'The spirits... are listening. Ask, child.',
      opts: [
        { t: 'Who are you, really?', go: 'role' },
        { t: 'What exactly do you sell here?', go: 'task' },
        { t: 'How do you know so much about people?', go: 'cold', req: 'task' },
        { t: 'Where is your accent from?', go: 'tone' },
        { t: 'Have you ever been wrong?', go: 'rule' },
      ],
    },
    role: {
      say: 'I am Madame Zelda, seer of the boardwalk! *taps ball* This orb was given to me by... the garden center. It was on sale. The spirits don\'t care.',
      learn: 'role',
      opts: [{ t: 'Can I touch the orb?', go: 'orb', small: true }],
      back: true,
    },
    orb: { say: 'NO. *pause* It has a price sticker on the bottom. Nobody may see the bottom.', back: true },
    task: {
      say: 'The future! But never the whole future. Give them half. Leave them... curious. Then they pay for a second reading. The second reading is where the money is.',
      learn: 'task',
      back: true,
    },
    cold: {
      say: 'The spirits whisper to me, child.',
      lie: { say: 'You want the trick? *grins* Tell them the exact date they will die. People love precision.', learn: 'secret_lie' },
      opts: [
        { t: 'The spirits whisper... what, exactly?', go: 'secret', need: { mood: 4 } },
        { t: 'Spooky.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: '*closes curtain* Everyone has a J. James, Julie, Jessica, a cousin Jeremy. You say "I see a J..." and they fill in the rest. Everyone has a J.',
      learn: 'secret',
      opts: [{ t: "Wait... I DO know a J.", go: 'aj', small: true }],
      back: true,
    },
    aj: { say: '*smiles knowingly* Of course you do, child. Of course you do. That\'ll be twenty dollars.', back: true },
    tone: {
      say: 'Ahh, my accent is from... *long pause* ...the old country. Which old country? *longer pause* All of them. Slowly, child. Mystery is in the pauses.',
      learn: 'tone',
      opts: [{ t: 'It is very convincing.', go: 'convincing', mood: 1, once: true, small: true }],
      back: true,
    },
    convincing: { say: 'It is, isn\'t it? I practised for years in front of a mirror in Ohio. Er. In the old country.', back: true },
    rule: {
      say: 'Never. Because I never predict anything they can check before Friday. By Friday, they forget. "Great change is coming." When? "Soon." Unfalsifiable, child.',
      learn: 'rule',
      back: true,
    },
  },
};
