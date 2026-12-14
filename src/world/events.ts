// Small things in the world can make Leo talk without passing callbacks down through every component.
export interface WorldSay {
  bubble: string;
  line: string[];
}

export function worldSay(bubble: string, line: string[]) {
  dispatchEvent(new CustomEvent<WorldSay>('llr-world-say', { detail: { bubble, line } }));
}
