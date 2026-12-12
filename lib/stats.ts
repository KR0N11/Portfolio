/*
  Numbers the scenes report about themselves, for the debug screen
  (components/DevNotes.tsx). Plain module state: the screen polls it.
*/
export const stats = {
  /** dots the current scene draws each frame: one per art pixel */
  dots: 0,
  /** which scene is drawing them */
  scene: "",
};
