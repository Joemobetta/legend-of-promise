import rawSaga from './saga.json';
import type { Chapter, Saga, Scene } from './types';

/**
 * The story data loaded from `src/story/saga.json`.
 * The reader reads chapters and scenes from this object only.
 */
export const saga = rawSaga as Saga;

export interface LocatedScene {
  chapter: Chapter;
  chapterIndex: number;
  scene: Scene;
  sceneIndex: number;
}

/** Find a scene by id across all chapters. Scene ids are unique saga-wide. */
export function findScene(sceneId: string, source: Saga = saga): LocatedScene | null {
  for (const [chapterIndex, chapter] of source.chapters.entries()) {
    const sceneIndex = chapter.scenes.findIndex((scene) => scene.id === sceneId);
    if (sceneIndex >= 0) {
      const scene = chapter.scenes[sceneIndex];
      if (scene) {
        return { chapter, chapterIndex, scene, sceneIndex };
      }
    }
  }
  return null;
}

/** Return the first readable scene: the first chapter's start scene, then its first scene. */
export function firstScene(source: Saga = saga): LocatedScene | null {
  for (const [chapterIndex, chapter] of source.chapters.entries()) {
    const startId = chapter.startScene;
    if (startId) {
      const located = findScene(startId, source);
      if (located) {
        return located;
      }
    }
    const scene = chapter.scenes[0];
    if (scene) {
      return { chapter, chapterIndex, scene, sceneIndex: 0 };
    }
  }
  return null;
}

/** Number of scenes across all chapters. */
export function countScenes(source: Saga = saga): number {
  return source.chapters.reduce((total, chapter) => total + chapter.scenes.length, 0);
}
