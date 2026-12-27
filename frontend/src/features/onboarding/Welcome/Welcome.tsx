import { useEffect, useRef, useState } from 'react';
import styles from './Welcome.module.css';

const STEPS = [
  {
    title: 'Pick a cell, then a number',
    text: 'Tap an empty cell, then a number under the board. A keyboard works too: arrows and digits.',
  },
  {
    title: 'Notes and hints',
    text: 'Turn on Notes to pencil in the numbers a cell could be. Each game has three hints.',
  },
  {
    title: 'Follow the highlights',
    text: 'Select a number to see every other one like it. A wavy underline marks a clash.',
  },
] as const;

/** A three step introduction to playing, over whatever is on screen. */
export function Welcome({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const step = STEPS[index] ?? STEPS[0];
  const last = index === STEPS.length - 1;

  useEffect(() => {
    const element = dialog.current;
    // Shown as a modal, which keeps focus inside. Simulated browsers lack it and just show it.
    if (element && typeof element.showModal === 'function') element.showModal();
    else element?.setAttribute('open', '');
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="welcome-title"
      onCancel={onClose}
    >
      <p className={styles.count}>
        {index + 1} of {STEPS.length}
      </p>
      <div aria-live="polite">
        <h2 id="welcome-title" className={styles.title}>
          {step.title}
        </h2>
        <p className={styles.text}>{step.text}</p>
      </div>
      <button
        type="button"
        className={styles.next}
        onClick={() => {
          if (last) onClose();
          else setIndex(index + 1);
        }}
      >
        {last ? 'Start playing' : 'Next'}
      </button>
      {!last && (
        <button type="button" className={styles.skip} onClick={onClose}>
          Skip
        </button>
      )}
    </dialog>
  );
}
