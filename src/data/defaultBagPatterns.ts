import { BagPattern } from '../types';
import { CHELSEA_PHOTO_BEIGE, SAM_CLUTCH_PHOTO_HANDLE_BEIGE } from '../utils/clutchVisuals';

export const DEFAULT_BAG_PATTERNS: BagPattern[] = [
  {
    id: 'pattern-chelsea-base',
    name: 'The Chelsea Base Bag Pattern',
    baseModel: 'Chelsea',
    difficulty: 'Advanced Beginner',
    hookSize: '6.0 mm (US J-10) or 7.0 mm',
    yarnWeight: 'Chunky Cotton Tube Yarn / 5mm Braided Cotton Cord (e.g. Mooaske Cotton)',
    approxYardage: '260 - 320 yards',
    skeinsEstimate: '3 to 4 standard skeins (approx. 200g - 250g each)',
    finishedDimensions: '10.5" W x 8.5" H x 3.5" D (Handle Drop: 9.0")',
    gauge: '10 sc x 9 rows in Knit / Center Single Crochet (CSC) = 4" x 4" (10 x 10 cm)',
    coverImage: CHELSEA_PHOTO_BEIGE,
    diagramType: 'chelsea-oval-tote',
    description: 'The foundational blueprint for all Chelsea silhouettes. Features a seamless structured oval base, dense waistcoat/center single crochet walls that stand upright without sagging, reinforced rim with built-in hardware anchors, integrated tubular shoulder loop handle, and the signature corner fringe tassel.',
    materialsRequired: [
      '3 - 4 Skeins Chunky Cotton Tube Yarn / 5mm Cord in main color (e.g. Beige / Oatmeal)',
      '2x Metal O-Rings or D-Rings (32mm - 38mm antique brass or gold)',
      '1x Magnetic Clasp Snap (18mm sew-in or prong type)',
      '1x Hook & Chain Engraved Metal Logo Plate',
      'Optional: Pre-cut drop-in canvas / linen inner lining fabric (12" x 10")'
    ],
    toolsRequired: [
      '6.0mm & 7.0mm Ergonomic Crochet Hooks',
      '4x Locking Stitch Markers (for corner oval increase tracking)',
      'Large-Eye Blunt Tapestry Needle',
      'Sharp Fabric Scissors & Measuring Tape',
      'Gold wire / metallic thread for corner tassel wrapping'
    ],
    abbreviations: [
      { term: 'Ch', definition: 'Chain' },
      { term: 'Sc', definition: 'Single Crochet' },
      { term: 'Sl St', definition: 'Slip Stitch' },
      { term: 'Inc', definition: 'Increase (2 single crochet stitches worked into the same stitch)' },
      { term: 'BLO', definition: 'Back Loop Only' },
      { term: 'CSC / Waistcoat', definition: 'Center Single Crochet (insert hook directly between the "V" legs of the stitch on previous round)' },
      { term: 'St(s)', definition: 'Stitch / Stitches' },
      { term: 'Rnd(s)', definition: 'Round / Rounds (worked in continuous spiral without joining unless specified)' }
    ],
    steps: [
      {
        id: 'c-step-1',
        sectionTitle: 'Section 1: Solid Oval Base Foundation',
        roundsOrRows: 'Foundation & Rnds 1 - 4',
        instruction: `1. Foundation Chain: With 6.0mm hook, Ch 19 firmly (approx. 7.5 inches long).
2. Rnd 1: Working into the back bumps of the chain, Sc in 2nd ch from hook and in next 16 ch across (17 sc). In the last chain, work 3 Sc to pivot smoothly around the end curve. Turn to work along the opposite side of the foundation chain: Sc in next 16 ch spaces. In the starting end space, work 2 Sc. (Do not slip stitch join; place stitch marker in first st to mark start of spiral rounds). [Total: 38 sts]
3. Rnd 2: Work Inc (2 sc) in first st, Sc in next 16 sts, Work Inc in next 3 end sts, Sc in next 16 sts, Work Inc in last 2 sts. [Total: 44 sts]
4. Rnd 3: Work (Sc 1, Inc 1), Sc in next 16 sts, Work (Sc 1, Inc 1) 3 times around curve, Sc in next 16 sts, Work (Sc 1, Inc 1) 2 times. [Total: 50 sts]
5. Rnd 4: Work (Sc 2, Inc 1), Sc in next 16 sts, Work (Sc 2, Inc 1) 3 times around curve, Sc in next 16 sts, Work (Sc 2, Inc 1) 2 times. [Total: 56 sts]
Base check: Flatten base oval with hands. It should measure approx. 10.0" long by 3.5" wide.`,
        stitchCount: '56 sts total at end of Rnd 4',
        tips: 'Keep tight, consistent tension on the corner curve increases so the base lies completely flat without cupping or waviness.',
      },
      {
        id: 'c-step-2',
        sectionTitle: 'Section 2: Base Ridge Transition & Wall Erection',
        roundsOrRows: 'Rnds 5 - 6',
        instruction: `1. Rnd 5 (Slip Stitch Rim): Work 1 Sl St in the Back Loop Only (BLO) of every stitch around the entire oval perimeter (56 sl sts). This creates a crisp horizontal framing ridge that forms the bottom edge of the bag.
2. Rnd 6 (Wall Foundation): Work 1 regular Sc into the back bar / 3rd loop directly behind each slip stitch around (56 sc). 
Notice how the fabric cleanly turns 90 degrees upward to begin the structured vertical wall.`,
        stitchCount: '56 sts around (no increases)',
        tips: 'Do not pull the slip stitches in Rnd 5 too tight, or it will draw the base inward. Keep them relaxed.',
      },
      {
        id: 'c-step-3',
        sectionTitle: 'Section 3: Seamless Tote Body Walls (Waistcoat / Center SC)',
        roundsOrRows: 'Rnds 7 - 22 (16 rounds)',
        instruction: `1. Switch to Center Single Crochet (CSC / Waistcoat Stitch): Insert hook directly between the vertical "V" legs of the single crochet stitch from the round below rather than under the top two loops. Yarn over and pull up loop to normal height, yarn over and pull through both loops.
2. Work CSC in continuous spiral rounds without joining for 16 full rounds (Rnds 7 through 22). 
3. The resulting knit-like rib texture provides superior lateral rigidity, preventing the bag from stretching or losing its shape when filled.
Height check: Measure bag height from base ridge to current working round. It should measure approx. 7.5 inches.`,
        stitchCount: '56 sts per round',
        tips: 'Center single crochet tends to be tight; pull your working loop up slightly higher before completing the stitch to maintain a supple, uniform stitch definition.',
      },
      {
        id: 'c-step-4',
        sectionTitle: 'Section 4: Upper Rim, D-Ring Anchors & Stiffening Edge',
        roundsOrRows: 'Rnds 23 - 25',
        instruction: `1. Rnd 23: Work 1 Sc in each st around. At the side fold creases (mark exactly opposite each other on the 2 short ends), slip the metal D-Ring/O-Ring flush behind the top edge and crochet through both the bag stitch and around the flat bottom bar of the D-Ring for 3 consecutive stitches to permanently anchor the hardware.
2. Rnd 24: Work 1 Sc in each st around (work into the top loops over the anchored D-ring bars).
3. Rnd 25 (Reinforced Top Lip): Work 1 snug Sl St in the front loop of every stitch around the top opening. Fasten off with an invisible needle join and weave in the tail securely.`,
        stitchCount: '56 sts around',
        tips: 'Anchoring the D-rings directly into the stitches during Rnd 23 gives 10x the strength compared to sewing them on afterward.',
      },
      {
        id: 'c-step-5',
        sectionTitle: 'Section 5: Integrated Shoulder Loop Strap & Signature Tassel',
        roundsOrRows: 'Strap Construction & Tassel Assembly',
        instruction: `1. Shoulder Strap: Using 7.0mm hook and double-strand yarn (or thick 3-loop Romanian Point Cord):
   - Leave a 12" tail, Ch 55 (approx. 20 inches).
   - Work 1 row of dense slip stitches into the back ridge bumps across the chain.
   - Attach securely to the side O-rings using the tapestry needle and reinforced whip stitches, weaving the tails back through the strap body.
2. Signature Corner Tassel:
   - Wrap yarn 25 times around a 6-inch piece of stiff cardboard.
   - Thread an 18" strand of yarn through the top fold and tie firmly with a double knot.
   - Cut bottom loops open. Wrap gold metallic wire or accent cotton cord 8 times around the tassel neck (1" down from top), tie tightly and bury tails inside the tassel skirt.
   - Attach to the front-left D-ring eyelet with a secure slip knot.`,
        stitchCount: '1 Strap (approx. 20" drop) + 1 Tassel (6" length)',
        tips: 'Steam or iron the tassel with low heat and trim the bottom straight with sharp shears for a salon-grade finish.',
      },
      {
        id: 'c-step-6',
        sectionTitle: 'Section 6: Hardware Mounting, Fabric Lining & Final Shaping',
        roundsOrRows: 'Finishing & Quality Check',
        instruction: `1. Magnetic Clasp: Center the male and female magnetic clasp halves 1 inch down from the top center rim on the interior walls. Secure backing washers with needle-nose pliers.
2. Hook & Chain Logo: Position the engraved metal logo plate horizontally centered on the front exterior, 2.5 inches below the top rim. Insert prong legs through the crochet stitches, place backplate on interior, and fold prongs flat.
3. Interior Lining (Optional): Drop in stitched fabric liner and hand-sew with blind whip stitches just below the Rnd 25 slip-stitch rim.
4. Steam Blocking: Stuff bag lightly with tissue or a towel and lightly steam with a handheld garment steamer to set the stitches into crisp, geometric alignment.`,
        stitchCount: 'Completed Chelsea Base Bag',
        tips: 'Never place hot iron directly on acrylic or synthetic tube yarn—always use steam or a cotton pressing cloth.',
      }
    ],
    variations: [
      {
        id: 'var-chelsea-mini',
        title: 'Chelsea MINI Silhouette Variation',
        badgeText: 'Petite Mini Handbag',
        description: 'A scaled-down mini version ideal for quick outings, phones, cardholders, and keys.',
        adjustments: [
          'Foundation: Ch 13 instead of Ch 19 with 5.5mm hook (base measures ~7.0" x 2.5")',
          'Base: Work Rnds 1 - 3 only (40 sts at end of base)',
          'Body Walls: Work 14 rounds of Center Single Crochet instead of 16 rounds',
          'Handle: Short rounded top loop handle (Ch 32) designed for forearm/hand carry'
        ],
        materialsAdjustment: 'Requires only 1.5 - 2 skeins (approx. 140 yards total)'
      },
      {
        id: 'var-chelsea-double',
        title: 'Chelsea Double Silhouette Variation',
        badgeText: 'Oversized Double Strand',
        description: 'An oversized, spacious shoulder tote worked with two strands of yarn held together for ultra-chunky texture.',
        adjustments: [
          'Use 8.0mm or 9.0mm hook holding 2 strands of yarn simultaneously throughout',
          'Foundation: Ch 23 (base measures ~13.5" x 4.5")',
          'Base: Work 5 rounds of oval increases (68 sts)',
          'Body Walls: Work 22 rounds for extra tote depth',
          'Reinforced double-thickness shoulder strap'
        ],
        materialsAdjustment: 'Requires 4 - 5 large skeins (approx. 380 - 450 yards total)'
      }
    ],
    stepPhotos: [
      {
        id: 'photo-chelsea-1',
        title: 'Solid Oval Base & Rim Transition',
        imageUrl: CHELSEA_PHOTO_BEIGE,
        caption: 'Flat oval base with Back-Loop slip-stitch transition creating crisp 90-degree side walls.'
      }
    ]
  },
  {
    id: 'pattern-sam-clutch-base',
    name: 'The Sam Clutch Base Pattern',
    baseModel: 'Sam Clutch',
    difficulty: 'Intermediate',
    hookSize: '5.5 mm (US I-9) or 6.0 mm',
    yarnWeight: 'High-Density Cotton Ribbon Yarn / Chunky T-Shirt Cord (e.g. Mooaske Ribbon)',
    approxYardage: '130 - 150 yards (Clutch requires min. 125 yards)',
    skeinsEstimate: '1.5 to 2 skeins (100m - 120m per skein)',
    finishedDimensions: '11.0" W x 6.5" H x 2.0" D (Folded Closed)',
    gauge: '11 sc x 10 rows in Modified Herringbone / Thermal SC = 4" x 4" (10 x 10 cm)',
    coverImage: SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
    diagramType: 'sam-clutch-envelope',
    description: 'The foundational blueprint for the iconic Sam Clutch collection. Engineered with a seamless single-piece envelope fold construction, dense geometric stitch texture, ergonomic integrated top-handle cutout, reinforced side gussets, magnetic clasp / metal kiss-lock framing, and clean perimeter edge border.',
    materialsRequired: [
      '1.5 - 2 Skeins Cotton Ribbon Yarn / Chunky T-Shirt Cord in main color (min. 125 yards)',
      '1x 20cm - 22cm Rectangular Gold Metal Kiss-Lock Frame OR 2x Hidden Magnetic Snap Fasteners (18mm)',
      '1x Hook & Chain Engraved Brass Logo Badge with mounting prongs',
      'Stiff Felt / Canvas Interfacing Sheet (9" x 5.5") for firm structured body support',
      'Optional: 1 Spool Gold Metallic Sequin Thread (for Sequin editions) or Extra 30 yds for Fringe'
    ],
    toolsRequired: [
      '5.5mm & 6.0mm Ergonomic Crochet Hooks',
      'Bent-Nose Jewelry Pliers (for metal kiss-lock frame crimping)',
      'High-Strength Craft / Fabric Glue (e.g. E6000 or Beacon Fabri-Tac)',
      'Tapestry Needle, Stitch Markers, Sharp Shears',
      'Blocking Board & Rust-Proof T-Pins'
    ],
    abbreviations: [
      { term: 'Ch', definition: 'Chain' },
      { term: 'Sc', definition: 'Single Crochet' },
      { term: 'Hdc', definition: 'Half Double Crochet' },
      { term: 'HBSC', definition: 'Herringbone Single Crochet (Insert hook in left vertical leg of previous st, then into next st space, YO and pull through, YO and pull through all 3 loops)' },
      { term: 'Sl St', definition: 'Slip Stitch' },
      { term: 'Dec', definition: 'Decrease (single crochet 2 together)' },
      { term: 'Sk', definition: 'Skip' },
      { term: 'St(s)', definition: 'Stitch / Stitches' },
      { term: 'Row(s)', definition: 'Flat rows worked back and forth, turning at end of each row' }
    ],
    steps: [
      {
        id: 's-step-1',
        sectionTitle: 'Section 1: Lower Front Wall Foundation',
        roundsOrRows: 'Rows 1 - 18',
        instruction: `1. Foundation Chain: With 5.5mm hook, Ch 29 loosely (approx. 11 inches wide).
2. Row 1: Sc in 2nd ch from hook and in each ch across, Ch 1, turn. (28 sts)
3. Rows 2 - 18 (Front Panel Height): Work Herringbone Single Crochet (HBSC) or Thermal SC in each stitch across. At the end of every row, Ch 1 and turn.
4. Measure front panel height: Should measure approx. 5.5 inches tall from starting chain.
5. The HBSC creates a thick, opaque herringbone weave that will never stretch or reveal clutch contents.`,
        stitchCount: '28 sts across every row',
        tips: 'Count your stitches every 4 rows to make sure you never drop or add an end stitch.',
      },
      {
        id: 's-step-2',
        sectionTitle: 'Section 2: Bottom Gusset & Base Fold Crease',
        roundsOrRows: 'Rows 19 - 21',
        instruction: `1. Row 19 (Base Depth Ridge): Work 1 row of Sl St in the Back Loop Only across (28 sts). This forms the lower corner fold crease.
2. Row 20 (Gusset Width): Ch 1, turn, work 1 row of standard Hdc across (28 sts) to give a roomy 1.5" base depth.
3. Row 21 (Back Wall Ridge): Work 1 row of Sl St in the Back Loop Only across. Ch 1, turn.`,
        stitchCount: '28 sts across',
        tips: 'The two slip-stitch rows create natural hinge lines so the clutch stands upright on a table without tipping.',
      },
      {
        id: 's-step-3',
        sectionTitle: 'Section 3: Back Panel Wall & Envelope Flap Extension',
        roundsOrRows: 'Rows 22 - 42 (21 rows)',
        instruction: `1. Rows 22 - 38 (Back Wall): Continue working HBSC across each row (28 sts) for 17 rows to mirror the height of the front panel (approx. 5.5 inches).
2. Rows 39 - 42 (Upper Flap Transition): Continue in pattern for 4 more rows to begin the fold-over envelope flap extending past the front rim.`,
        stitchCount: '28 sts across',
        tips: 'Keep working yarn consistent in tension so the back panel matches the front width exactly.',
      },
      {
        id: 's-step-4',
        sectionTitle: 'Section 4: Integrated Oval Top Handle Cutout (Top Handle Model)',
        roundsOrRows: 'Rows 43 - 48',
        instruction: `1. Row 43 (Handle Opening): Work 7 HBSC, Ch 14 loosely (skipping 14 center stitches), work 7 HBSC in remaining sts. Ch 1, turn. (This opens the center oval grip).
2. Row 44 (Bridging Handle): Work 7 HBSC, work 16 Sc tightly around the 14-chain loop (encasing the chain for a padded grip), work 7 HBSC across last 7 sts. Ch 1, turn. [Total: 30 sts]
3. Rows 45 - 47 (Flap Border): Work 1 Sc in each st across.
4. Row 48 (Tapered Flap Edging): Work 1 Sl St, 1 Sc, 1 Hdc, Sc across to last 3 sts, 1 Hdc, 1 Sc, 1 Sl St. Fasten off.`,
        stitchCount: '30 sts around handle bridge',
        tips: 'If building the "No Handle / Clasp Pouch" model, skip the chain opening in Row 43 and work 6 straight rows of Sc before attaching the metal kiss-lock frame.',
      },
      {
        id: 's-step-5',
        sectionTitle: 'Section 5: Side Gusset Seaming & Structural Assembly',
        roundsOrRows: 'Seaming & Interfacing Insertion',
        instruction: `1. Blocking: Pin flat fabric on blocking board and steam gently to ensure exact 11" x 18" rectangle dimensions.
2. Interfacing: Cut structured stiffener felt 0.5" smaller than front and back panels. Place inside against the wrong side of the crochet piece.
3. Side Seams: Fold the front panel upward along the lower gusset crease so Row 1 aligns with Row 38. With right sides facing out, join yarn at bottom corner and work neat slip-stitch seams through both layers up each side edge.
4. Fasten off and weave all tails securely into the interior gusset seam.`,
        stitchCount: '2 Side Seams Joined',
        tips: 'Working the side seams on the exterior with tight slip stitches adds a tailored piping accent along both clutch edges.',
      },
      {
        id: 's-step-6',
        sectionTitle: 'Section 6: Clasp Installation, Logo Mounting & Embellishments',
        roundsOrRows: 'Finishing & Accents',
        instruction: `1. Magnetic Clasp Fastener: Center the dual magnetic snaps on the interior underside of the envelope flap and the front wall. Press prong legs through the fabric and bend flat against the backing discs.
2. Optional Metal Kiss-Lock Frame (For No Handle Model): Apply bead of craft glue along inside channel of 20cm metal frame. Press clutch top rim into channel using wooden spatula. Clamp corners firmly with padded pliers. Allow to cure for 4 hours.
3. Hook & Chain Logo Badge: Center the brass logo badge 1.5 inches below the handle opening on the front flap. Press prongs through and flatten on interior.
4. Optional Sequins / Fringe: If adding cascading gold sequins or bottom fringe, hitch fringe cords into the bottom gusset seam at 0.5" intervals and trim to 5" length.`,
        stitchCount: 'Completed Sam Clutch',
        tips: 'Always test magnetic snap hold with the clutch filled before final stitching to ensure snap clicks shut effortlessly.',
      }
    ],
    variations: [
      {
        id: 'var-sam-no-handle',
        title: 'Sam Clutch - No Handle Metal Clasp Pouch',
        badgeText: 'Metal Clasp Pouch',
        description: 'A minimalist, ultra-chic handheld clutch featuring a solid top rim framed by a gold metal kiss-lock closure.',
        adjustments: [
          'Skip Section 4 handle cutout (do not chain 14)',
          'Work 6 straight rows of single crochet to finish the top edge',
          'Mount 20cm rectangular gold metal kiss-lock clasp frame onto the upper rim with fabric cement and crimp corners'
        ],
        materialsAdjustment: 'Requires 1x 20cm metal kiss-lock frame'
      },
      {
        id: 'var-sam-sequins',
        title: 'Sam Clutch with Cascading Gold Sequins',
        badgeText: 'Luxury Evening Sequin',
        description: 'Embellished with cascading shimmering gold disc sequins woven into every row of the clutch body.',
        adjustments: [
          'Hold 1 strand of metallic gold disc sequin yarn together with the main cotton cord from Row 1 through the entire piece',
          'Push sequins toward the right (exterior) side of the work as you complete each stitch'
        ],
        materialsAdjustment: 'Add 1 spool (100m) metallic gold disc sequin yarn'
      },
      {
        id: 'var-sam-fringe',
        title: 'Sam Clutch with Dramatic Fringe Accent',
        badgeText: 'Boho Fringe',
        description: 'Features dramatic cascading 6-inch fringe along the bottom seam.',
        adjustments: [
          'Cut forty 12-inch strands of cotton ribbon yarn',
          'Using crochet hook, fold pairs of strands in half and attach with lark\'s head knots across the bottom gusset ridge st-by-st',
          'Trim fringe evenly in a slight chevron or straight line'
        ],
        materialsAdjustment: 'Add 35 yards extra yarn for fringe'
      }
    ],
    stepPhotos: [
      {
        id: 'photo-sam-1',
        title: 'Envelope Blueprint & Top Handle Cutout',
        imageUrl: SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
        caption: 'Flat envelope construction showing front wall, gusset fold, back wall, and top handle grip.'
      }
    ]
  }
];
