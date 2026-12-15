/**
 * Shape of `src/story/saga.json`.
 *
 * Root
 * - `title`: story title shown across the app.
 * - `chapters`: ordered list of chapters. Empty until the story is added.
 */
export interface Saga {
  title: string;
  chapters: Chapter[];
}

/**
 * Chapter
 * - `id`: unique chapter id.
 * - `number`: chapter number used in the reader label.
 * - `title`: chapter title.
 * - `startScene`: id of the scene where the chapter opens.
 * - `scenes`: scenes that belong to the chapter.
 */
export interface Chapter {
  id: string;
  number: number;
  title: string;
  startScene: string;
  scenes: Scene[];
}

/**
 * Scene
 * - `id`: unique scene id across the whole saga.
 * - `title`: optional scene heading.
 * - `text`: scene prose shown in the reader.
 * - `choices`: links to later scenes. An empty list marks an end point.
 */
export interface Scene {
  id: string;
  title?: string;
  text: string;
  choices?: Choice[];
}

/**
 * Choice
 * - `label`: choice text shown on the button.
 * - `next`: id of the scene this choice opens. It can point to a scene in
 *   the same chapter or in a later chapter.
 */
export interface Choice {
  label: string;
  next: string;
}
