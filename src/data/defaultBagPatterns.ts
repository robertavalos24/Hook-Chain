import { BagPattern } from '../types';
import { CHELSEA_PHOTO_BEIGE, SAM_CLUTCH_PHOTO_HANDLE_BEIGE } from '../utils/clutchVisuals';

export const DEFAULT_BAG_PATTERNS: BagPattern[] = [
  {
    id: 'pattern-chelsea-base',
    name: 'The Chelsea Base Bag Pattern',
    baseModel: 'Chelsea',
    difficulty: 'Advanced Beginner',
    hookSize: 'Click to specify hook size (e.g. 6.0 mm)',
    yarnWeight: 'Click to specify yarn weight',
    approxYardage: 'Click to specify yardage',
    skeinsEstimate: 'Click to specify estimated skeins',
    finishedDimensions: 'Click to specify finished dimensions',
    gauge: 'Click to specify gauge',
    coverImage: CHELSEA_PHOTO_BEIGE,
    diagramType: 'chelsea-oval-tote',
    description: 'This is the draft workspace for your proprietary Chelsea Base Bag pattern. Use the editor below to input your exact step-by-step crochet instructions, required stitches, materials, and notes. When ready, you can publish or export your patterns for sale.',
    materialsRequired: [
      'Enter first material item (e.g. 3 Skeins Chunky Cotton Tube Yarn)'
    ],
    toolsRequired: [
      'Enter required tools (e.g. 6.0mm Crochet Hook, Stitch Markers)'
    ],
    abbreviations: [
      { term: 'Ch', definition: 'Chain' },
      { term: 'Sc', definition: 'Single Crochet' },
      { term: 'Sl St', definition: 'Slip Stitch' }
    ],
    steps: [
      {
        id: 'c-step-1',
        sectionTitle: 'Section 1: Oval Base Foundation',
        roundsOrRows: 'Rnds 1 - 4',
        instruction: 'Write your custom foundation and oval base instructions here. You can edit this step or add more steps using the editing tools below.',
        stitchCount: 'Enter stitch count for this section',
        tips: 'Enter a tip or warning here'
      }
    ],
    variations: [
      {
        id: 'var-chelsea-mini',
        title: 'Chelsea MINI Silhouette Variation',
        badgeText: 'Mini Handbag',
        description: 'A scaled-down variation of your Chelsea base model. Enter details of how to modify the base pattern here (e.g., stitch modifications, shorter strap).',
        adjustments: [
          'E.g. Chain 13 instead of 19',
          'E.g. Work 12 wall rounds instead of 16'
        ],
        materialsAdjustment: 'E.g. Requires only 1.5 - 2 skeins'
      }
    ],
    stepPhotos: [
      {
        id: 'photo-chelsea-1',
        title: 'Reference Photo',
        imageUrl: CHELSEA_PHOTO_BEIGE,
        caption: 'You can upload your own progress or step-by-step workspace photo here.'
      }
    ]
  },
  {
    id: 'pattern-sam-clutch-base',
    name: 'The Sam Clutch Base Pattern',
    baseModel: 'Sam Clutch',
    difficulty: 'Intermediate',
    hookSize: 'Click to specify hook size (e.g. 5.5 mm)',
    yarnWeight: 'Click to specify yarn weight',
    approxYardage: 'Click to specify yardage',
    skeinsEstimate: 'Click to specify estimated skeins',
    finishedDimensions: 'Click to specify finished dimensions',
    gauge: 'Click to specify gauge',
    coverImage: SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
    diagramType: 'sam-clutch-envelope',
    description: 'This is the draft workspace for your proprietary Sam Clutch Base pattern. Use the editor below to input your exact step-by-step crochet instructions, required stitches, materials, and notes. When ready, you can publish or export your patterns for sale.',
    materialsRequired: [
      'Enter first material item (e.g. 2 Skeins Cotton Ribbon Yarn)'
    ],
    toolsRequired: [
      'Enter required tools (e.g. 5.5mm Crochet Hook, Clasp Frame)'
    ],
    abbreviations: [
      { term: 'Ch', definition: 'Chain' },
      { term: 'Sc', definition: 'Single Crochet' },
      { term: 'Hdc', definition: 'Half Double Crochet' }
    ],
    steps: [
      {
        id: 's-step-1',
        sectionTitle: 'Section 1: Lower Front Wall Foundation',
        roundsOrRows: 'Rows 1 - 18',
        instruction: 'Write your custom foundation and front panel instructions here. You can edit this step or add more steps using the editing tools below.',
        stitchCount: 'Enter stitch count for this section',
        tips: 'Enter a tip or warning here'
      }
    ],
    variations: [
      {
        id: 'var-sam-no-handle',
        title: 'Sam Clutch - No Handle Metal Clasp Pouch',
        badgeText: 'Metal Clasp',
        description: 'A minimalist variation of your Sam Clutch. Enter details of how to modify the base pattern here (e.g., skipping handle loops, adding metal frames).',
        adjustments: [
          'E.g. Skip handle cutout',
          'E.g. Attach metal clasp frame to the upper rim'
        ],
        materialsAdjustment: 'E.g. Add 1x 20cm metal kiss-lock frame'
      }
    ],
    stepPhotos: [
      {
        id: 'photo-sam-1',
        title: 'Reference Photo',
        imageUrl: SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
        caption: 'You can upload your own progress or step-by-step workspace photo here.'
      }
    ]
  }
];
