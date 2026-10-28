/**
 * Nex, the guide (borrowed from ai-idea-validator, where Nex investigates ideas). Every pose has a
 * hand-cut sprite at public/nex/<emotion>.webp. Nex speaks one short line per moment; the content
 * itself stays on the page, so Nex never repeats it.
 */
export const NEX_EMOTIONS = [
  "idle", "listen", "think", "talk", "happy", "idea", "search", "sleep", "sad",
  "star", "confident", "calm", "nerd", "confused", "surprised", "wink", "love",
] as const;

export type NexEmotion = (typeof NEX_EMOTIONS)[number];

export interface NexMoment {
  emotion: NexEmotion;
  line: string;
}
