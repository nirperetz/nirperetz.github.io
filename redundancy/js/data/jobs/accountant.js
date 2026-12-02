export default {
  id: 'accountant',
  title: 'Tax Accountant',
  place: 'Ledger & Sons',
  propName: 'calculator',
  station: 'paperDesk',
  theme: 'office',
  salary: 4200,
  outfit: { shirt: '#e8e4d8', pants: '#4a4a52', hat: 'visor', accessory: 'tie' },
  intro: 'Receipts. Receipts everywhere.',

  insights: {
    role: { text: 'You are a tax accountant who has seen every kind of receipt known to humankind.', note: 'Has seen every receipt' },
    task: { text: 'Turn a shoebox of crumpled receipts into a finished tax return before the deadline.', note: 'Shoebox → tax return' },
    secret: { text: "A home office is anywhere you've ever opened a laptop. Including the bath.", note: 'Bath = home office' },
    tone: { text: 'Calm, monotone, and faintly disappointed in everyone.', note: 'Monotone disappointment' },
    rule: { text: "Never ask a client 'what is this?' about a receipt. You don't want to know.", note: 'Never ask "what is this?"' },
  },
  lies: {
    secret_lie: {
      slot: 'secret',
      text: 'Claim your dog as a dependent. The tax office loves dogs.',
      note: 'Dog as a dependent?',
      fail: 'TEST RUN: 4,000 dogs claimed as dependents. The tax office does not love dogs. A labrador is now under audit.',
    },
  },
  decoys: {
    role: 'You are a fun party accountant who hates numbers.',
    task: 'Guess the totals. Round to the nearest million.',
    secret: 'Hide everything in a mattress.',
    tone: 'Bubbly and excited, like a game show host.',
    rule: 'Always question every receipt in great detail.',
  },
  fails: {
    role: 'TEST RUN: "Numbers are BORING, let\'s do shots!" The return is filed as a cocktail menu.',
    task: 'TEST RUN: "About a million? Sure." A florist now owes eleven million in tax.',
    secret: 'TEST RUN: The AI recommends the mattress. The client\'s savings are now 80% bedbugs.',
    tone: 'TEST RUN: "YOU\'VE WON... AN AUDIT!" *confetti* The client faints into the shoebox.',
    rule: 'TEST RUN: "What is this receipt for 40 kilos of glitter and a goat?" The client explains. The AI requests therapy.',
  },
  success: 'TEST RUN: "Mm. A bath. That\'s a home office. Mm." *sigh* The return is filed in 11 minutes. Refund of $312. Nobody is happy, but everyone is compliant.',

  dialog: {
    start: {
      say: "*doesn't look up* If you're here about the deadline, it's tomorrow. If you're here about a refund, no. If you're here about anything else, also no.",
      opts: [
        { t: "I'm here to learn about accountancy.", go: 'learn', free: true },
        { t: 'Do you ever smile?', go: 'smile', free: true },
      ],
    },
    learn: { say: '*looks up, suspicious* Nobody has ever said that. Ever. Sit. No, don\'t sit, that chair is a filing system.', opts: [{ t: '(Stand awkwardly)', go: 'hub', free: true }] },
    smile: { say: 'Once. In 1998. Someone filed early. It was a mistake, they were a year early. I stopped smiling.', opts: [{ t: 'Fair.', go: 'hub', free: true }] },
    hub: {
      say: 'Mm. Questions. Fine.',
      opts: [
        { t: 'How long have you done this?', go: 'role' },
        { t: 'What is your actual job?', go: 'task' },
        { t: 'How do you get clients a refund?', go: 'refund', req: 'task' },
        { t: 'How do you deliver bad news?', go: 'tone' },
        { t: 'Any receipts you regret reading?', go: 'rule' },
      ],
    },
    role: {
      say: 'Thirty-one years. I have seen every receipt. Every. Single. One. Parking. Lunches. A yacht. A yacht that was "for a cat". Nothing surprises me.',
      learn: 'role',
      opts: [{ t: 'A yacht for a cat?', go: 'catyacht', small: true }],
      back: true,
    },
    catyacht: { say: 'The cat was named "Business Expense". So, technically, it was deductible. I respected it.', back: true },
    task: {
      say: 'People bring me a shoebox. Crumpled receipts, chewing gum, sometimes a live moth. I turn it into a tax return before the deadline. That is the whole job.',
      learn: 'task',
      opts: [{ t: 'That sounds like actual magic.', go: 'magic', mood: 1, once: true, small: true }],
      back: true,
    },
    magic: { say: '...Magic. Hm. *the corner of a mouth twitches* That is the nicest thing anyone has said about spreadsheets. Go on.', back: true },
    refund: {
      say: 'Refunds come from deductions. Legal ones. Very legal.',
      lie: { say: "*flatly* Claim the dog as a dependent. They love dogs. Everyone knows that. Go on, write it down.", learn: 'secret_lie' },
      opts: [
        { t: "What's your favorite deduction? Off the record.", go: 'secret', need: { mood: 4 } },
        { t: 'Very legal. Got it.', go: 'hub', free: true },
      ],
    },
    secret: {
      say: '*leans in* A home office is anywhere you have ever opened a laptop. The kitchen. The car. The bath. I have filed eighty baths this year.',
      learn: 'secret',
      back: true,
    },
    tone: {
      say: 'Calm. Monotone. A little disappointed. "You owe four thousand." *sigh* Never raise your voice. Let the sigh do the work.',
      learn: 'tone',
      back: true,
    },
    rule: {
      say: 'Never ask "what is this?" about a receipt. I asked once. "40 kilos of glitter and a goat." I still don\'t sleep. Just. Don\'t ask.',
      learn: 'rule',
      back: true,
    },
  },
};
