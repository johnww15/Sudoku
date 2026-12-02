import { gradePuzzle, parsePuzzle } from '@sudoku/shared';

const STATUS_TEXT = {
  invalid: 'invalid (two givens clash, or the grid is malformed)',
  unsolvable: 'no solution',
  unique: 'exactly 1',
  multiple: 'not unique (at least 2)',
} as const;

const input = process.argv[2];
if (!input) {
  console.error('Usage: npm run grade -w scripts -- <81-character puzzle, 0 or . for blanks>');
  process.exit(2);
}

try {
  parsePuzzle(input);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(2);
}

const grade = gradePuzzle(input);
console.log(`Givens:           ${grade.givens}`);
console.log(`Solutions:        ${STATUS_TEXT[grade.status]}`);

if (grade.status !== 'unique') {
  console.log('Difficulty:       not graded');
  process.exit(1);
}

if (grade.difficulty === null) {
  console.log('Difficulty:       beyond the supported techniques (would need guessing)');
  process.exit(1);
}

console.log(`Difficulty:       ${grade.difficulty}`);
console.log(`Hardest technique: ${grade.hardestTechnique ?? 'none'}`);
console.log(`Score:            ${grade.score}`);
console.log('Techniques used:');
for (const [name, count] of Object.entries(grade.techniqueCounts)) {
  console.log(`  ${name.padEnd(18)} x${count}`);
}
