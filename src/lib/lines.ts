// Everything Leo says, in one place. Each line is a list of parts; every part is recorded ahead of time as a natural
// voice clip (scripts/voice-lines.ts lists them all, scripts/make-voice.py records them). A part with no recording
// falls back to the device's own voice, so new text always works.

export type Parts = string[];

/** Titles for the end-of-round celebration. */
export const CHEERS = ['Roar-some!', 'Amazing!', 'You did it!', 'Super star!', 'Way to go!', 'Fantastic!'];

// Pools Leo picks from, so kids don't hear the same thing over and over.
export const PRAISE = [
  'Yes!', 'Great job!', 'You got it!', 'Awesome!', 'Super!', 'Way to go!', 'Nice work!', 'Roar-some!', 'Wow!', 'Perfect!',
  "You're a star!", 'High five!', 'Fantastic!', 'Excellent!', "That's right!", 'Look at you go!', 'Amazing!', 'Woo-hoo!',
  'You nailed it!', 'Super duper!',
];
export const RETRY = [
  'Oops! Try again.', 'Not quite. Try again!', 'Almost! Give it another try.', "Okay, let's try that again.",
  'So close! One more time.', 'Good try! Try once more.', "Uh-oh! Let's try again.", "Nice try! You've got this.",
];
export const STARTS = ["Let's go!", 'Ready? Here we go!', "Let's do this!", 'Time to play!'];
export const HALFWAY = ['Halfway there!', "You're halfway done!", 'Keep it up! Halfway there!'];
export const LAST = ['Last one!', 'Here comes the last one!', 'One more to go!'];
export const STREAKS: Record<number, string> = {
  3: 'Three in a row! You are on fire!',
  5: 'Five in a row! Unstoppable!',
  8: 'Eight in a row! You are a reading lion!',
};
export const TICKLES = ['Hee hee! That tickles!', 'Roar!', 'Hi, friend!', 'Boop!', 'I love reading with you!', "You're doing great!", 'Wheee!'];

const recent = new Map<string[], string[]>();
/** A random line from a pool, never one of the last few said. */
export const LEO_TAPS = ['I love to read!', 'Tap a hut to play with me!', 'Roar! Books are the best!', 'Reading makes me happy!'];

export function pick(pool: string[]): string {
  const last = recent.get(pool) ?? [];
  const fresh = pool.filter((x) => !last.includes(x));
  const choice = fresh[Math.floor(Math.random() * fresh.length)] ?? pool[0];
  recent.set(pool, [...last, choice].slice(-Math.min(4, pool.length - 1)));
  return choice;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** How a letter is said on its own: "B." reads as "bee". */
export const letterClip = (l: string) => l.toUpperCase() + '.';

/** How a tile is said when tapped: a letter's name, or each letter of a chunk. */
export const tileParts = (t: string): Parts => t.split('').map(letterClip);

export const L = {
  // Welcome and sign-in
  hiLeo: (): Parts => ["Roar! Hi, I'm Leo!"],
  letsPlay: (): Parts => ["Let's play!"],
  tapTeacher: (): Parts => ['Tap your teacher!'],
  findName: (): Parts => ['Find your name and tap it!'],
  typeName: (): Parts => ['Type your first name.'],
  pickAnimal: (): Parts => ['Pick your animal!'],
  hiThere: (): Parts => ['Hi there! Welcome to the pride!'],
  homeMissions: (): Parts => ['Welcome back! Tap a mission from your teacher.'],
  homeFree: (): Parts => ['Welcome back! What do you want to play?'],
  levelName: (name: string): Parts => [name + '!'],
  pickSoundGame: (): Parts => ['Pick a sound game!'],
  pickWordKind: (): Parts => ['Pick the kind of words to build!'],
  skillName: (kid: string): Parts => [kid + '!'],

  // Shared
  oops: (): Parts => [pick(RETRY)],
  praise: (): Parts => [pick(PRAISE)],
  keepGoing: (): Parts => ["Let's keep going!"],
  yes: (): Parts => ['Yes!'],
  roundEnd: (title: string, stars: number): Parts => [title, `You earned ${stars} ${stars === 1 ? 'star' : 'stars'}!`],

  // Sound Builder
  findLetter: (l: string): Parts => [`Find the letter ${l.toUpperCase()}.`],
  findPartner: (l: string): Parts => [`Find the little letter that goes with big ${l.toUpperCase()}.`],
  thatsLetter: (l: string): Parts => [`That's ${l.toUpperCase()}.`],
  firstSoundOfKeyword: (word: string, where: 'first' | 'last'): Parts => [cap(word) + '.', `Which letter makes the ${where} sound in ${word}?`],
  keywordPraise: (word: string, where: 'first' | 'last', l: string): Parts => [
    `${cap(word)} ${where === 'first' ? 'starts' : 'ends'} with ${l.toUpperCase()}.`,
  ],
  edgeSound: (word: string, which: 'first' | 'last'): Parts => [cap(word) + '.', `What is the ${which} sound in ${word}?`],
  edgePraise: (word: string, which: 'first' | 'last', l: string): Parts => [
    `${cap(word)} ${which === 'first' ? 'starts' : 'ends'} with ${l.toUpperCase()}.`,
  ],
  middleSound: (word: string): Parts => [cap(word) + '.', `What sound is in the middle of ${word}?`],
  middlePraise: (word: string, v: string): Parts => [`${cap(word)} has ${v.toUpperCase()} in the middle.`],
  rhymeWith: (word: string): Parts => [`Which one rhymes with ${word}?`],
  rhymePraise: (a: string, b: string): Parts => [cap(a) + '.', cap(b) + '.', 'They rhyme!'],
  word: (w: string): Parts => [cap(w) + '.'],
  thisOne: (): Parts => ['This one!'],
  notQuiteTryAgain: (): Parts => [pick(RETRY)],
  chainIntro: (from: string, to: string): Parts => [`This says ${from}.`, `Change ${from} to ${to}.`, 'Drag a new letter on top of one letter.'],
  chainNext: (from: string, to: string): Parts => [`Now change ${from} to ${to}.`],
  chainTapSlot: (): Parts => ['Now tap the letter to change.'],
  chainWrong: (to: string, shiny: boolean): Parts => ["Hmm, that's not it.", `Let's make ${to}.`, shiny ? 'Try the shiny one!' : 'Try again!'],
  chainRight: (to: string): Parts => [cap(to) + '!'],
  chainReveal: (to: string): Parts => [`It's ${to}.`, "Let's keep going!"],

  // Word Builder
  buildListenFirst: (w: string): Parts => ['Listen.', cap(w) + '.', `Build the word ${w}.`],
  buildListen: (w: string): Parts => [cap(w) + '.', `Build the word ${w}.`],
  buildPictureFirst: (): Parts => ['What is this? Build the word with the tiles.'],
  buildPicture: (): Parts => ['Build the word for this picture.'],
  built: (w: string): Parts => [`You built ${w}!`],
  buildReveal: (w: string, tiles: string[]): Parts => [`It's ${w}.`, ...tiles.flatMap(tileParts), cap(w) + '.', "Let's keep going!"],
  buildAlmost: (w: string | null): Parts => (w ? ['Almost!', cap(w) + '.', 'Try the shiny tile.'] : ['Almost! Try the shiny tile.']),
  buildClose: (w: string | null): Parts => (w ? ['Close! Listen.', cap(w) + '.'] : ['So close! Try again.']),

  // Story Builder
  pickStory: (): Parts => ['Pick a story to build!'],
  pickFriend: (): Parts => ['Who should be in your story? Pick a name.'],
  pickHero: (): Parts => ['Now pick an animal friend for the story.'],
  name: (n: string): Parts => [n + '.'],
  heroWord: (w: string): Parts => [`The ${w}!`],
  building: (name: string, hero: string): Parts => [`${name} and the ${hero}!`, "Let's build it!"],
  readYourself: (): Parts => ['Read each page. Tap the arrow when you are ready for the next page.'],
  title: (t: string): Parts => [t + '.'],
  questionsIntro: (readAloud: boolean): Parts => (readAloud ? ['Now some questions.'] : ['Now answer some questions about the story.']),
  question: (q: string, choices: string[]): Parts => [q, ...choices.map((c) => c.replace(/[.!?"]+$/g, '').replace(/^"/, '') + '?')],
  storyRight: (): Parts => [],

  // Round flow and fun
  start: (): Parts => [pick(STARTS)],
  halfway: (): Parts => [pick(HALFWAY)],
  last: (): Parts => [pick(LAST)],
  streak: (n: number): Parts => (STREAKS[n] ? [STREAKS[n]] : []),
  tickle: (): Parts => [pick(TICKLES)],
  golden: (): Parts => ['Golden question! Can you get it?'],
  goldenWin: (): Parts => ['You got the golden question!'],
  giftReady: (): Parts => ['You earned a surprise! Tap the present!'],
  newSticker: (): Parts => ['Wow! A new sticker for your sticker book!'],
  starsToSticker: (n: number): Parts => [n === 1 ? 'Just one more star until your next sticker!' : `${n} more stars until your next sticker!`],
  rankUp: (rank: string): Parts => [`Hooray! You are a ${rank} now!`],
  stickerBook: (): Parts => ['Here is your sticker book!'],

  // The 3D world
  worldHello: (): Parts => ['Hi there! Tap a hut to play, or tap things to find surprises!'],
  leoTap: (): Parts => [pick(LEO_TAPS)],
  signTap: (): Parts => ['We are the Leary Lions! Roar!'],
  journey: (): Parts => ['Look how far you have come!'],
  missionsFirst: (): Parts => ["Let's do your missions first! Tap one at the bottom."],
  found: (a: string, word: string, letter: string): Parts => [`You found ${a} ${word}!`, `${letter} is for ${word}!`],
  animal: (a: string, word: string, letter: string): Parts => [`${cap(a)} ${word}!`, `${letter} is for ${word}!`],
  allFound: (): Parts => ['You found every surprise! You are a super explorer!'],
  bought: (a: string, name: string): Parts => [`You got ${a} ${name}!`, 'Look in your yard!'],
  needStars: (): Parts => ['You need more stars. Play a game to earn some!'],
  yardFull: (): Parts => ['Your yard is full! What a cozy den.'],
  worldBits: (): Parts => ['Splash!', 'H is for hippo!', 'F is for flamingo!', 'Whoosh! What a big fire!', 'M is for monkey!', 'P is for parrot!'],
  arrive: (place: 'sounds' | 'words' | 'stories' | 'den'): Parts => [
    {
      sounds: 'Welcome to the Sound Builder hut! Let\'s play with sounds!',
      words: 'Welcome to the Word Builder hut! Let\'s build some words!',
      stories: 'Welcome to the story treehouse! Let\'s build a story!',
      den: 'Welcome home to my den! What should we get for the yard?',
    }[place],
  ],
  storyWrong: (answer: string): Parts => ['Not quite. The answer is:', answer.replace(/^"|"$/g, '')],
};

/** A word from a story page, as it is said when tapped. */
export const storyWord = (raw: string) => {
  const w = raw.replace(/[^A-Za-z'-]/g, '');
  return w ? cap(w.toLowerCase()) + '.' : '';
};
