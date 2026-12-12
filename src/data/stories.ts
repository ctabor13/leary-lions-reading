// The Story Builder library. Each story is decodable for its pattern, plus a small set of sight words.
// Kids "build" a story by picking a friend (a name) and an animal; {name}, {hero} and {pic} fill in.
import type { PatternId, StoryPage, StoryQuestion } from '../types';

export const SIGHT_WORDS = [
  'a', 'the', 'is', 'to', 'and', 'i', 'you', 'we', 'he', 'she', 'me', 'be', 'was', 'said', 'my', 'has', 'his', 'her',
  'of', 'go', 'no', 'so', 'see', 'look', 'are', 'for', 'what', 'where', 'they', 'have', 'do', 'put', 'want', 'wants',
  'come', 'here', 'like', 'play', 'with', 'all', 'too', 'into', 'there', 'one', 'two', 'by', 'saw', 'then', 'this',
  'that', 'it', 'in', 'on', 'at', 'can', 'up', 'yes', 'oh', 'out', 'little', 'down', 'does', 'did', 'who', 'how',
  'eat', 'ate', 'goes', 'very', 'now', 'some', 'gives', 'says', 'your', 'from', 'were', 'happy', 'okay', 'ok', 'an',
];

export interface Hero {
  word: string;
  pic: string;
}

export const NAMES: { name: string; pic: string }[] = [
  { name: 'Sam', pic: '🧒' }, { name: 'Max', pic: '👦' }, { name: 'Pam', pic: '👧' }, { name: 'Ben', pic: '👦🏽' },
  { name: 'Meg', pic: '👧🏼' }, { name: 'Tim', pic: '👦🏻' }, { name: 'Kim', pic: '👧🏾' }, { name: 'Gus', pic: '🧒🏿' },
  { name: 'Jen', pic: '👧🏽' },
];

export interface LibraryStory {
  id: string;
  title: string;
  /** The pattern the story practices (CVC stories practice all short vowels). */
  pattern: PatternId | 'cvc';
  heroes: Hero[];
  pages: StoryPage[];
  questions: StoryQuestion[];
}

// In questions, '$hero' in a choice means the child's animal, '$other' another animal from the story's list.
export const LIBRARY: LibraryStory[] = [
  {
    id: 'cvc-hat',
    title: 'The Big Hat',
    pattern: 'cvc',
    heroes: [{ word: 'cat', pic: '🐱' }, { word: 'rat', pic: '🐀' }, { word: 'pig', pic: '🐷' }, { word: 'bug', pic: '🐛' }],
    pages: [
      { text: '{name} has a big hat.', pic: '🎩' },
      { text: 'The hat is red.', pic: '🎩' },
      { text: '{name} has a {hero} too.', pic: '{pic}' },
      { text: 'The {hero} can sit in the hat!', pic: '{pic}🎩' },
      { text: 'The {hero} naps in the hat.', pic: '😴' },
      { text: '{name} can not get the hat.', pic: '🤷' },
      { text: 'So {name} gets a cap.', pic: '🧢' },
      { text: '{name} has a cap. The {hero} has a hat!', pic: '🧢{pic}' },
    ],
    questions: [
      { q: 'What did {name} have at the start?', choices: ['a hat', 'a bag', 'a van'], pics: ['🎩', '👜', '🚐'], answer: 0 },
      { q: 'Who naps in the hat?', choices: ['$hero', '$other', '$other'], answer: 0 },
      { q: 'What did {name} get at the end?', choices: ['a map', 'a cap', 'a pan'], pics: ['🗺️', '🧢', '🍳'], answer: 1 },
    ],
  },
  {
    id: 'cvc-mud',
    title: 'Mud and a Tub',
    pattern: 'cvc',
    heroes: [{ word: 'dog', pic: '🐶' }, { word: 'pig', pic: '🐷' }, { word: 'hen', pic: '🐔' }, { word: 'fox', pic: '🦊' }],
    pages: [
      { text: '{name} has a {hero}.', pic: '{pic}' },
      { text: 'The {hero} can run and hop.', pic: '🏃' },
      { text: 'The {hero} runs in the mud.', pic: '🐾' },
      { text: 'Yuck! The {hero} is a mess!', pic: '😝' },
      { text: '{name} gets a tub.', pic: '🛁' },
      { text: '{name} puts the {hero} in the tub.', pic: '{pic}🛁' },
      { text: 'Rub, rub, rub!', pic: '🧼' },
      { text: 'The {hero} is not a mess. It is wet!', pic: '💦' },
    ],
    questions: [
      { q: 'Where did the {hero} run?', choices: ['in the mud', 'on a bus', 'in a box'], pics: ['🐾', '🚌', '📦'], answer: 0 },
      { q: 'What did {name} get?', choices: ['a net', 'a tub', 'a hat'], pics: ['🥅', '🛁', '🎩'], answer: 1 },
      { q: 'How is the {hero} at the end?', choices: ['sad', 'hot', 'wet'], pics: ['😢', '🔥', '💦'], answer: 2 },
    ],
  },
  {
    id: 'cvc-box',
    title: 'Get in the Box',
    pattern: 'cvc',
    heroes: [{ word: 'cat', pic: '🐱' }, { word: 'fox', pic: '🦊' }, { word: 'dog', pic: '🐶' }, { word: 'pig', pic: '🐷' }],
    pages: [
      { text: '{name} has a big box.', pic: '📦' },
      { text: 'Can the {hero} fit in the box?', pic: '{pic}📦' },
      { text: 'The {hero} hops in. It can fit!', pic: '{pic}' },
      { text: '{name} sits on the rug.', pic: '🧒' },
      { text: 'Pop! The {hero} is not in the box.', pic: '💨' },
      { text: 'Where is the {hero}? It is on the bed!', pic: '🛏️' },
      { text: '{name} and the {hero} nap on the bed.', pic: '😴' },
    ],
    questions: [
      { q: 'What did {name} have?', choices: ['a cup', 'a box', 'a bag'], pics: ['☕', '📦', '👜'], answer: 1 },
      { q: 'Who hops in the box?', choices: ['$hero', '$other', '$other'], answer: 0 },
      { q: 'Where is the {hero} at the end?', choices: ['in the box', 'on the bus', 'on the bed'], pics: ['📦', '🚌', '🛏️'], answer: 2 },
    ],
  },
  {
    id: 'digraph-fish',
    title: 'The Fish in the Dish',
    pattern: 'digraph',
    heroes: [{ word: 'cat', pic: '🐱' }, { word: 'duck', pic: '🦆' }, { word: 'chick', pic: '🐤' }],
    pages: [
      { text: '{name} has a fish.', pic: '🐟' },
      { text: 'The fish is in a dish.', pic: '🍽️' },
      { text: 'The {hero} can see the fish.', pic: '{pic}👀' },
      { text: 'The {hero} wants the fish!', pic: '{pic}' },
      { text: '{name} said, "Shh! Get back!"', pic: '🤫' },
      { text: 'The {hero} sat on the rug. It did not get the fish.', pic: '{pic}' },
      { text: '{name} gets the {hero} a dish of milk.', pic: '🥛' },
      { text: 'The {hero} is glad. The fish is glad, too!', pic: '😺' },
    ],
    questions: [
      { q: 'What is in the dish?', choices: ['a shell', 'a fish', 'a sock'], pics: ['🐚', '🐟', '🧦'], answer: 1 },
      { q: 'What did {name} say?', choices: ['"Shh! Get back!"', '"Yes, get it!"', '"Hop on!"'], answer: 0 },
      { q: 'What did the {hero} get?', choices: ['the fish', 'a chip', 'milk'], pics: ['🐟', '🍟', '🥛'], answer: 2 },
    ],
  },
  {
    id: 'digraph-ship',
    title: 'On the Ship',
    pattern: 'digraph',
    heroes: [{ word: 'cat', pic: '🐱' }, { word: 'dog', pic: '🐶' }, { word: 'chick', pic: '🐤' }],
    pages: [
      { text: '{name} and the {hero} get on a ship.', pic: '🚢' },
      { text: 'The ship is big and red.', pic: '🚢' },
      { text: '{name} can see a shell.', pic: '🐚' },
      { text: 'Then {name} can see a fish!', pic: '🐟' },
      { text: 'Splash! The {hero} fell in!', pic: '💦' },
      { text: '{name} gets the {hero} with a net.', pic: '🥅' },
      { text: 'The {hero} is wet. {name} has a hug for it.', pic: '🤗' },
    ],
    questions: [
      { q: 'Where are {name} and the {hero}?', choices: ['on a bus', 'on a ship', 'in a van'], pics: ['🚌', '🚢', '🚐'], answer: 1 },
      { q: 'What did {name} see first?', choices: ['a shell', 'a fish', 'a rock'], pics: ['🐚', '🐟', '🪨'], answer: 0 },
      { q: 'How did {name} get the {hero}?', choices: ['with a dish', 'with a net', 'with a sock'], pics: ['🍽️', '🥅', '🧦'], answer: 1 },
    ],
  },
  {
    id: 'blend-rock',
    title: 'The Big Rock',
    pattern: 'blend',
    heroes: [{ word: 'frog', pic: '🐸' }, { word: 'crab', pic: '🦀' }, { word: 'skunk', pic: '🦨' }],
    pages: [
      { text: 'A {hero} sat on a big rock.', pic: '{pic}🪨' },
      { text: 'The {hero} had a snack.', pic: '🍿' },
      { text: 'Then the {hero} spots a black bug.', pic: '🐛' },
      { text: 'The {hero} jumps to get the bug.', pic: '{pic}' },
      { text: 'Splash! The {hero} fell in the pond.', pic: '💦' },
      { text: 'The {hero} swims and swims.', pic: '🏊' },
      { text: 'At last, the {hero} gets back to the rock.', pic: '🪨' },
      { text: 'The {hero} rests in the sun.', pic: '☀️' },
    ],
    questions: [
      { q: 'Where did the {hero} sit?', choices: ['on a rock', 'on a sled', 'in a tent'], pics: ['🪨', '🛷', '⛺'], answer: 0 },
      { q: 'What did the {hero} want to get?', choices: ['a drum', 'a bug', 'a flag'], pics: ['🥁', '🐛', '🚩'], answer: 1 },
      { q: 'Where did the {hero} fall?', choices: ['in the pond', 'in a truck', 'on a plant'], pics: ['💦', '🚚', '🪴'], answer: 0 },
    ],
  },
  {
    id: 'blend-camp',
    title: 'Camp in a Tent',
    pattern: 'blend',
    heroes: [{ word: 'frog', pic: '🐸' }, { word: 'crab', pic: '🦀' }, { word: 'skunk', pic: '🦨' }],
    pages: [
      { text: '{name} and the {hero} camp in a tent.', pic: '⛺' },
      { text: 'They get a snack and milk.', pic: '🥛' },
      { text: '{name} has a drum. Tap, tap, tap!', pic: '🥁' },
      { text: 'The {hero} claps and claps.', pic: '👏' },
      { text: 'Then a truck stops by the tent.', pic: '🚚' },
      { text: 'It is a gift for {name}!', pic: '🎁' },
      { text: 'It is a flag. {name} sets the flag on the tent.', pic: '🚩' },
    ],
    questions: [
      { q: 'Where do they camp?', choices: ['in a tent', 'on a sled', 'on a ship'], pics: ['⛺', '🛷', '🚢'], answer: 0 },
      { q: 'What did {name} play?', choices: ['a drum', 'a clock', 'a plug'], pics: ['🥁', '🕰️', '🔌'], answer: 0 },
      { q: 'What was the gift?', choices: ['a crab', 'a flag', 'a dress'], pics: ['🦀', '🚩', '👗'], answer: 1 },
    ],
  },
  {
    id: 'cvce-kite',
    title: 'The Kite at the Lake',
    pattern: 'cvce',
    heroes: [{ word: 'snake', pic: '🐍' }, { word: 'whale', pic: '🐳' }, { word: 'ape', pic: '🦍' }],
    pages: [
      { text: '{name} has a kite.', pic: '🪁' },
      { text: 'The kite is white.', pic: '🪁' },
      { text: '{name} and the {hero} take the kite to the lake.', pic: '🏞️' },
      { text: 'The kite rose up, up, up!', pic: '🪁' },
      { text: 'Oh no! The kite is stuck on a pole.', pic: '😮' },
      { text: 'The {hero} can save the kite!', pic: '{pic}' },
      { text: '{name} said, "You are a fine {hero}!"', pic: '😊' },
      { text: 'They ate cake at home.', pic: '🎂' },
    ],
    questions: [
      { q: 'What did {name} have?', choices: ['a bike', 'a kite', 'a cube'], pics: ['🚲', '🪁', '🧊'], answer: 1 },
      { q: 'Where did they take the kite?', choices: ['to the lake', 'to a cave', 'to the store'], pics: ['🏞️', '🕳️', '🏪'], answer: 0 },
      { q: 'What did they eat at home?', choices: ['grapes', 'a bone', 'cake'], pics: ['🍇', '🦴', '🎂'], answer: 2 },
    ],
  },
  {
    id: 'cvce-bike',
    title: 'A Bike Ride',
    pattern: 'cvce',
    heroes: [{ word: 'snake', pic: '🐍' }, { word: 'ape', pic: '🦍' }, { word: 'mule', pic: '🫏' }],
    pages: [
      { text: '{name} has a bike.', pic: '🚲' },
      { text: '{name} rides to see the {hero}.', pic: '🚲' },
      { text: 'The {hero} has a rope and a cone.', pic: '🪢🍦' },
      { text: 'They make a game with the rope.', pic: '🪢' },
      { text: 'They take turns. It is fun!', pic: '😊' },
      { text: 'Then they ride home side by side.', pic: '🏠' },
      { text: '{name} waves. "Bye, {hero}!"', pic: '👋' },
    ],
    questions: [
      { q: 'How did {name} get there?', choices: ['on a bike', 'on a plane', 'on a whale'], pics: ['🚲', '🛩️', '🐳'], answer: 0 },
      { q: 'What did the {hero} have?', choices: ['a kite', 'a rope and a cone', 'a rose'], pics: ['🪁', '🪢', '🌹'], answer: 1 },
      { q: 'What did {name} do at the end?', choices: ['wave', 'skate', 'smile'], pics: ['👋', '⛸️', '😊'], answer: 0 },
    ],
  },
  {
    id: 'r-farm',
    title: 'Storm at the Farm',
    pattern: 'r-ctrl',
    heroes: [{ word: 'horse', pic: '🐴' }, { word: 'bird', pic: '🐦' }, { word: 'turkey', pic: '🦃' }],
    pages: [
      { text: '{name} is on a farm.', pic: '🚜' },
      { text: 'The farm has a big red barn.', pic: '🏚️' },
      { text: 'A {hero} is in the barn.', pic: '{pic}' },
      { text: 'The {hero} has corn for lunch.', pic: '🌽' },
      { text: 'Then a storm starts. It is dark.', pic: '⛈️' },
      { text: 'The {hero} is scared.', pic: '😨' },
      { text: '{name} sits with the {hero} in the barn.', pic: '🤗' },
      { text: 'The storm stops. The {hero} is not scared.', pic: '🌈' },
    ],
    questions: [
      { q: 'Where is the {hero}?', choices: ['in a car', 'in the barn', 'in the park'], pics: ['🚗', '🏚️', '🏞️'], answer: 1 },
      { q: 'What did the {hero} eat?', choices: ['corn', 'a star', 'a fork'], pics: ['🌽', '⭐', '🍴'], answer: 0 },
      { q: 'What came to the farm?', choices: ['a shark', 'a storm', 'a nurse'], pics: ['🦈', '⛈️', '🧑‍⚕️'], answer: 1 },
    ],
  },
  {
    id: 'r-star',
    title: 'The Star',
    pattern: 'r-ctrl',
    heroes: [{ word: 'bird', pic: '🐦' }, { word: 'horse', pic: '🐴' }, { word: 'shark', pic: '🦈' }],
    pages: [
      { text: 'It is dark. {name} sees a star.', pic: '⭐' },
      { text: '"I want that star," said the {hero}.', pic: '{pic}' },
      { text: 'The {hero} jumps for the star. It is too far!', pic: '⭐' },
      { text: '{name} gets a jar.', pic: '🫙' },
      { text: '{name} puts a glow stick in the jar.', pic: '✨' },
      { text: 'Now the {hero} has a star in a jar!', pic: '🫙✨' },
      { text: 'The {hero} gives {name} a big hug. "Thanks!"', pic: '🤗' },
    ],
    questions: [
      { q: 'What did the {hero} want?', choices: ['a star', 'a car', 'corn'], pics: ['⭐', '🚗', '🌽'], answer: 0 },
      { q: 'What did {name} get?', choices: ['a fork', 'a jar', 'a shirt'], pics: ['🍴', '🫙', '👕'], answer: 1 },
      { q: 'Why could the {hero} not get the star?', choices: ['It was too far.', 'It was a storm.', 'It was in a barn.'], answer: 0 },
    ],
  },
  {
    id: 'vt-rain',
    title: 'The Rain Train',
    pattern: 'vowel-team',
    heroes: [{ word: 'snail', pic: '🐌' }, { word: 'goat', pic: '🐐' }, { word: 'sheep', pic: '🐑' }, { word: 'seal', pic: '🦭' }],
    pages: [
      { text: 'It is a day of rain.', pic: '🌧️' },
      { text: 'A {hero} waits by the road.', pic: '{pic}🛣️' },
      { text: 'The {hero} needs to get home.', pic: '🏠' },
      { text: 'A train comes by. Toot, toot!', pic: '🚆' },
      { text: 'The {hero} gets on the train with {name}.', pic: '🚆' },
      { text: 'The train goes past trees and a stream.', pic: '🌳' },
      { text: 'At last, the {hero} is home. It can eat and sleep.', pic: '😴' },
    ],
    questions: [
      { q: 'What was the day like?', choices: ['sunny', 'rain', 'snow'], pics: ['☀️', '🌧️', '❄️'], answer: 1 },
      { q: 'How did the {hero} get home?', choices: ['on a boat', 'on a train', 'on a bike'], pics: ['⛵', '🚆', '🚲'], answer: 1 },
      { q: 'What did the {hero} do at home?', choices: ['eat and sleep', 'play in snow', 'read a book'], pics: ['😴', '❄️', '📖'], answer: 0 },
    ],
  },
  {
    id: 'vt-boat',
    title: 'Sail to the Beach',
    pattern: 'vowel-team',
    heroes: [{ word: 'goat', pic: '🐐' }, { word: 'sheep', pic: '🐑' }, { word: 'bee', pic: '🐝' }],
    pages: [
      { text: '{name} has a boat.', pic: '⛵' },
      { text: '{name} and the {hero} sail on the sea.', pic: '🌊' },
      { text: 'The {hero} sees a seal!', pic: '🦭' },
      { text: 'The seal can float and swim.', pic: '🦭' },
      { text: 'Then the wind blows. The boat goes fast!', pic: '💨' },
      { text: '{name} and the {hero} sail to the beach.', pic: '🏖️' },
      { text: 'They eat a peach and play in the sand.', pic: '🍑' },
    ],
    questions: [
      { q: 'What did the {hero} see?', choices: ['a snail', 'a seal', 'a tree'], pics: ['🐌', '🦭', '🌳'], answer: 1 },
      { q: 'Where did they sail to?', choices: ['the beach', 'the road', 'the moon'], pics: ['🏖️', '🛣️', '🌕'], answer: 0 },
      { q: 'What did they eat?', choices: ['soap', 'a peach', 'a leaf'], pics: ['🧼', '🍑', '🍃'], answer: 1 },
    ],
  },
  {
    id: 'oi-clown',
    title: 'The Clown in Town',
    pattern: 'diphthong',
    heroes: [{ word: 'cow', pic: '🐮' }, { word: 'owl', pic: '🦉' }, { word: 'mouse', pic: '🐭' }],
    pages: [
      { text: 'A clown is in town.', pic: '🤡' },
      { text: 'The clown has a toy box for {name}.', pic: '🧸' },
      { text: 'Then a {hero} pops out of the box!', pic: '{pic}' },
      { text: '{name} shouts, "Wow!"', pic: '😮' },
      { text: '{name} and the {hero} go round and round.', pic: '🔄' },
      { text: 'The {hero} finds a coin on the ground.', pic: '🪙' },
      { text: 'The clown, {name}, and the {hero} all take a bow.', pic: '🙇' },
    ],
    questions: [
      { q: 'Who had the toy box?', choices: ['a clown', 'a cow', 'a boy'], pics: ['🤡', '🐮', '👦'], answer: 0 },
      { q: 'What did the {hero} find?', choices: ['a crown', 'a coin', 'a toy'], pics: ['👑', '🪙', '🧸'], answer: 1 },
      { q: 'What did {name} shout?', choices: ['"Wow!"', '"Ouch!"', '"Boo!"'], answer: 0 },
    ],
  },
  {
    id: 'le-apple',
    title: 'The Little Apple',
    pattern: 'cle',
    heroes: [{ word: 'turtle', pic: '🐢' }, { word: 'beetle', pic: '🪲' }, { word: 'eagle', pic: '🦅' }],
    pages: [
      { text: 'A little {hero} sees an apple.', pic: '{pic}🍎' },
      { text: 'The apple is on a table.', pic: '🍎' },
      { text: 'The {hero} wants to nibble the apple.', pic: '{pic}' },
      { text: 'The table is too tall for the {hero}!', pic: '😟' },
      { text: '{name} gives the {hero} a little apple.', pic: '🍎' },
      { text: 'The {hero} has a nibble. Yum!', pic: '😋' },
      { text: 'Then they play with bubbles.', pic: '🫧' },
    ],
    questions: [
      { q: 'What did the {hero} want?', choices: ['a candle', 'an apple', 'a bottle'], pics: ['🕯️', '🍎', '🍼'], answer: 1 },
      { q: 'Where was the apple?', choices: ['on a table', 'in a bottle', 'in a puzzle'], pics: ['🍽️', '🍼', '🧩'], answer: 0 },
      { q: 'What did they play with?', choices: ['a puzzle', 'a candle', 'bubbles'], pics: ['🧩', '🕯️', '🫧'], answer: 2 },
    ],
  },
  {
    id: 'two-picnic',
    title: 'The Picnic',
    pattern: 'two-syl',
    heroes: [{ word: 'rabbit', pic: '🐰' }, { word: 'kitten', pic: '🐱' }, { word: 'panda', pic: '🐼' }],
    pages: [
      { text: '{name} and a {hero} go on a picnic.', pic: '🧺' },
      { text: 'They have a basket of muffins.', pic: '🧁' },
      { text: 'They sit on a blanket at sunset.', pic: '🌅' },
      { text: 'An insect lands on a muffin!', pic: '🐞' },
      { text: 'The {hero} is upset.', pic: '😟' },
      { text: '{name} sets the insect on a tulip.', pic: '🌷' },
      { text: 'The insect is happy. The {hero} is happy, too.', pic: '😊' },
    ],
    questions: [
      { q: 'What was in the basket?', choices: ['lemons', 'muffins', 'magnets'], pics: ['🍋', '🧁', '🧲'], answer: 1 },
      { q: 'What landed on a muffin?', choices: ['an insect', 'a robot', 'a dragon'], pics: ['🐞', '🤖', '🐉'], answer: 0 },
      { q: 'Where did {name} set the insect?', choices: ['in the basket', 'on a helmet', 'on a tulip'], pics: ['🧺', '⛑️', '🌷'], answer: 2 },
    ],
  },
];

/** Which library stories fit a set of patterns (any short-vowel CVC pattern matches the CVC stories). */
export function storiesFor(patterns: PatternId[] | undefined): LibraryStory[] {
  if (!patterns?.length) return LIBRARY;
  const wantsCvc = patterns.some((p) => p.startsWith('cvc-'));
  const fit = LIBRARY.filter((s) => (s.pattern === 'cvc' ? wantsCvc : patterns.includes(s.pattern)));
  return fit.length ? fit : LIBRARY.filter((s) => s.pattern === 'cvc');
}

export interface BuiltStory {
  id: string;
  title: string;
  pages: StoryPage[];
  questions: StoryQuestion[];
  hero?: Hero;
  name?: string;
}

/** Fill a library story with the child's choices. */
export function buildStory(s: LibraryStory, name: string, hero: Hero): BuiltStory {
  const fill = (t: string) => t.replace(/\{name\}/g, name).replace(/\{hero\}/g, hero.word).replace(/\{pic\}/g, hero.pic);
  const others = s.heroes.filter((h) => h.word !== hero.word);
  const extra = [{ word: 'zebra', pic: '🦓' }, { word: 'owl', pic: '🦉' }];
  const pool = [...others, ...extra];
  return {
    id: s.id,
    title: fill(s.title),
    hero,
    name,
    pages: s.pages.map((p) => ({ text: fill(p.text), pic: fill(p.pic) })),
    questions: s.questions.map((q) => {
      let o = 0;
      const choices: string[] = [];
      const pics: string[] = [];
      q.choices.forEach((c, i) => {
        if (c === '$hero') {
          choices.push('the ' + hero.word);
          pics.push(hero.pic);
        } else if (c === '$other') {
          const h = pool[o++ % pool.length];
          choices.push('the ' + h.word);
          pics.push(h.pic);
        } else {
          choices.push(fill(c));
          pics.push(q.pics?.[i] ?? '');
        }
      });
      return { q: fill(q.q), choices, pics: pics.some(Boolean) ? pics : undefined, answer: q.answer };
    }),
  };
}
