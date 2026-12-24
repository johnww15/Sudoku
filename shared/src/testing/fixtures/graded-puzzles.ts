import type { Difficulty } from '../../engine/grader/grader';
import type { TechniqueName } from '../../engine/state';

export interface GradedPuzzle {
  puzzle: string;
  difficulty: Difficulty;
  /** The heaviest technique the human solver needed (the grader never requires guessing). */
  hardestTechnique: TechniqueName;
  /** Technique score recorded when the puzzle was added; tests allow a tolerance around it. */
  score: number;
}

/**
 * Unique puzzles with their grades. Mined with a throwaway generator and checked by the solver;
 * two examples for each technique that can be the hardest one a puzzle needs.
 */
export const GRADED_PUZZLES: readonly GradedPuzzle[] = [
  {
    puzzle: '905000007060720091702001068040519672671302900509007143096083004204170809087950000',
    difficulty: 'easy',
    hardestTechnique: 'nakedSingle',
    score: 34,
  },
  {
    puzzle: '805236009060194508491570630630902005907053260208600091080029013040000020720480900',
    difficulty: 'easy',
    hardestTechnique: 'nakedSingle',
    score: 34,
  },
  {
    puzzle: '560810423040562180012000590051970364479003200300120050038000641024380975090006030',
    difficulty: 'easy',
    hardestTechnique: 'nakedSingle',
    score: 33,
  },
  {
    puzzle: '349007065060451002501360807008004200912006008456830001080043019673918524000000780',
    difficulty: 'easy',
    hardestTechnique: 'nakedSingle',
    score: 34,
  },
  {
    puzzle: '040009307800000094076000000090060400000403006300007082007050840009000070000038000',
    difficulty: 'medium',
    hardestTechnique: 'hiddenSingle',
    score: 71,
  },
  {
    puzzle: '020430910469052700710000540800200600100000008236809105080001007070500294000300800',
    difficulty: 'medium',
    hardestTechnique: 'nakedSingle',
    score: 44,
  },
  {
    puzzle: '385000000067000024010700000000000000130546090040000051004028079001037005003400610',
    difficulty: 'medium',
    hardestTechnique: 'hiddenSingle',
    score: 52,
  },
  {
    puzzle: '265100078030000091001307000406070830002603750503809062004062900680900040329000010',
    difficulty: 'medium',
    hardestTechnique: 'nakedSingle',
    score: 41,
  },
  {
    puzzle: '070000540000003208500007010000600002400005000000090000005406780800030009601000050',
    difficulty: 'hard',
    hardestTechnique: 'nakedPair',
    score: 79,
  },
  {
    puzzle: '003001502070000800400720000500200300000076000001930000307000004000000000902100006',
    difficulty: 'hard',
    hardestTechnique: 'hiddenPair',
    score: 81,
  },
  {
    puzzle: '080050060400000005301400007000509084009004102020010000200340009100800000000001000',
    difficulty: 'hard',
    hardestTechnique: 'nakedPair',
    score: 80,
  },
  {
    puzzle: '000300002930070050070054000060000400005040026098000000300000840000000000800095070',
    difficulty: 'hard',
    hardestTechnique: 'hiddenPair',
    score: 96,
  },
  {
    puzzle: '810020070005000000300597000008010300600000002000006409500000100000079000030060704',
    difficulty: 'hard',
    hardestTechnique: 'boxLineReduction',
    score: 94,
  },
  {
    puzzle: '003000105900800000005403200000008021000000900740100080300906000006200400007000060',
    difficulty: 'hard',
    hardestTechnique: 'pointingPair',
    score: 79,
  },
  {
    puzzle: '070600100300050800004300000092000008708504003430018000000000050000063900000040002',
    difficulty: 'hard',
    hardestTechnique: 'pointingPair',
    score: 85,
  },
  {
    puzzle: '068004200200000090000007850000708003002300000090000080500870000100040060600500009',
    difficulty: 'hard',
    hardestTechnique: 'boxLineReduction',
    score: 103,
  },
  {
    puzzle: '387000000500300900900005048008900075650100000000000100790200013000004096005000000',
    difficulty: 'insane',
    hardestTechnique: 'hiddenTriple',
    score: 108,
  },
  {
    puzzle: '000035970170004050050000008800560310090001000500307000080000200902400061000700009',
    difficulty: 'insane',
    hardestTechnique: 'nakedTriple',
    score: 85,
  },
  {
    puzzle: '000200507350900206002003100500004010001502800080160000000320460010490050000007000',
    difficulty: 'insane',
    hardestTechnique: 'xWing',
    score: 103,
  },
  {
    puzzle: '080000000900005870000078063700003690600080007020650000294000000000040000005000230',
    difficulty: 'insane',
    hardestTechnique: 'xWing',
    score: 151,
  },
  {
    puzzle: '071900300040003000006800095010700000090000042002000050000470800000091400004030070',
    difficulty: 'insane',
    hardestTechnique: 'nakedTriple',
    score: 111,
  },
  {
    puzzle: '405900701090000048300070900010030000000700080700528000000643070630007000009050000',
    difficulty: 'insane',
    hardestTechnique: 'xyWing',
    score: 138,
  },
  {
    puzzle: '050460190400000080030007400005028000004010005020005608000850720040201830072000500',
    difficulty: 'insane',
    hardestTechnique: 'xyWing',
    score: 97,
  },
  {
    puzzle: '640000000000000050730210080000940010008002000000000470070300500000096000003007092',
    difficulty: 'insane',
    hardestTechnique: 'swordfish',
    score: 145,
  },
  {
    puzzle: '000002901017000003052900000040700000000000036006004085009100000300000000270048600',
    difficulty: 'insane',
    hardestTechnique: 'swordfish',
    score: 206,
  },
];
