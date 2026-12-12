export type Level = 'sounds' | 'words' | 'stories';

export type SoundSkill =
  | 'letter-names'
  | 'letter-sounds'
  | 'first-sound'
  | 'middle-sound'
  | 'last-sound'
  | 'rhyme'
  | 'chains';

export type PatternId =
  | 'cvc-a' | 'cvc-e' | 'cvc-i' | 'cvc-o' | 'cvc-u'
  | 'digraph' | 'blend' | 'cvce' | 'r-ctrl' | 'vowel-team' | 'diphthong' | 'cle' | 'two-syl';

export type WordMode = 'picture' | 'listen' | 'mixed';
export type LetterCase = 'upper' | 'lower' | 'match';

/** What a teacher asks for. The same shape drives free play, so every activity takes one of these. */
export interface ActivitySpec {
  level: Level;
  /** sounds: which skill. words: 'build'. stories: 'read'. */
  skill: SoundSkill | 'build' | 'read';
  patterns?: PatternId[];
  mode?: WordMode;
  count?: number;
  letterCase?: LetterCase;
  /** Letters to practice for letter names / sounds, e.g. "satpin". Empty means all. */
  letters?: string;
  /** Word builder: use chunk tiles (sh, ai, ar...) or single letters. */
  chunks?: boolean;
  /** Stories: a specific story (library id or custom story id). Empty means "any that fits the patterns". */
  storyId?: string;
}

export interface Assignment extends ActivitySpec {
  id: string;
  classId: string;
  targetType: 'class' | 'group' | 'student';
  targetIds: string[];
  title: string;
  active: boolean;
  createdAt: string;
}

export interface ClassInfo {
  id: string;
  teacherName: string;
  className: string;
  freePlay?: boolean;
}

export interface Student {
  id: string;
  classId: string;
  name: string;
  avatar: string;
  readAloud: boolean;
  createdAt: string;
}

export interface Group {
  id: string;
  classId: string;
  name: string;
  studentIds: string[];
}

export interface ItemDetail {
  /** What was asked, e.g. "cat" or "b". */
  item: string;
  /** What the child ended with. */
  answer: string;
  correct: boolean;
  /** Tries before getting it right (1 = first try). */
  tries: number;
}

export interface ResultRow {
  id: string;
  ts: string; // ISO time
  /** The device's local date, YYYY-MM-DD. */
  date?: string;
  classId: string;
  studentId: string;
  studentName: string;
  level: Level;
  skill: string;
  /** Human label, e.g. "Rhyming" or "Word Builder: Short a". */
  label: string;
  patterns: string;
  correct: number;
  total: number;
  stars: number;
  seconds: number;
  assignmentId?: string;
  details: ItemDetail[];
}

export interface StoryPage {
  text: string;
  pic: string;
}

export interface StoryQuestion {
  q: string;
  choices: string[];
  /** Pictures for the choices, same order (optional). */
  pics?: string[];
  answer: number;
}

export interface CustomStory {
  id: string;
  classId: string;
  title: string;
  patterns: PatternId[];
  pages: StoryPage[];
  questions: StoryQuestion[];
  createdAt: string;
}

export interface TeacherData {
  klass: ClassInfo;
  students: Student[];
  groups: Group[];
  assignments: Assignment[];
  stories: CustomStory[];
  results: ResultRow[];
}

export interface StudentHome {
  student: Student;
  klass: ClassInfo;
  assignments: Assignment[];
  stories: CustomStory[];
  stars: number;
  /** Assignment ids finished today, with the best stars. */
  doneToday: Record<string, number>;
}
