// Development only: what the robot player (e2e/) needs to answer like a child. The
// screen shows the question; the robot also needs the right answer, and for the
// manipulatives a way to give it (moving cubes and beads by taps is the child's part).
// In the production build this does nothing.

import { useEffect } from 'react';

export interface RobotHook {
  /** the answer as the exercise reads it: digits, or the value of a tile */
  answer: string;
  /** the question's answer mode, e.g. 'keypad', 'choice', 'tenFrame' */
  mode: string;
  /** gives an answer as if the child had made it */
  submit(input: string): void;
}

declare global {
  interface Window {
    __mathRobot?: RobotHook;
  }
}

export function useRobotHook(hook: RobotHook): void {
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__mathRobot = hook;
    return () => {
      if (window.__mathRobot === hook) delete window.__mathRobot;
    };
  });
}
