// Coordinates aligned to the official Tampereen Joulutori 2026 area map
// (91e17b5c-tamperee_joulutorin_aluekartta_2026.jpg) with clockwise SVG angles
// verified for >= 4 px clearance between all 57 stalls and open walking aisles.
import type { MapSlot } from '../../api/types'

export const VIEWBOX = { x: 105, y: 268, w: 1790, h: 1028 }

export const toPct = (x: number, y: number) => ({
  left: `${((x - VIEWBOX.x) / VIEWBOX.w) * 100}%`,
  top: `${((y - VIEWBOX.y) / VIEWBOX.h) * 100}%`,
})

export const SQUARE_PATH = 'M135 285 L595 285 Q825 415 1095 445 L1800 445 L1800 1152 L135 1152 Z'

// [number, cx, cy, rotationDegClockwise, w, h]
export const STALLS: Array<[number, number, number, number, number?, number?]> = [
  // NW Kauppakatu Avenue (1–4 north row, 5–9 south row)
  [1, 392, 306, 32, 62, 36],
  [2, 454, 344, 32, 62, 36],
  [3, 530, 391, 32, 92, 44],
  [4, 624, 454, 32, 40, 30],
  [5, 322, 396, 32, 62, 36],
  [6, 384, 435, 32, 62, 36],
  [7, 446, 474, 32, 62, 36],
  [8, 518, 519, 32, 86, 38],
  [9, 574, 602, -58, 86, 40],

  // West Fountain Courtyard Arc (10–13)
  [10, 474, 586, 32, 68, 36],
  [11, 376, 574, -18, 78, 36],
  [12, 294, 646, -62, 78, 36],
  [13, 272, 750, -86, 78, 36],

  // Left Craft Teardrop Loop (14–23)
  [14, 668, 720, 0, 96, 40],
  [15, 576, 752, -44, 62, 34],
  [16, 532, 812, -66, 62, 34],
  [17, 508, 882, -82, 62, 34],
  [18, 516, 956, 72, 62, 34],
  [19, 574, 1012, 14, 62, 34],
  [20, 652, 1000, -32, 62, 34],
  [21, 698, 938, -72, 62, 34],
  [22, 712, 866, -90, 62, 34],
  [23, 712, 794, -90, 62, 34],

  // Southwest Perimeter Arc (24–29)
  [24, 388, 948, 78, 64, 34],
  [25, 412, 1016, 60, 64, 34],
  [26, 462, 1072, 38, 64, 34],
  [27, 530, 1102, 14, 64, 34],
  [28, 604, 1108, 0, 66, 34],
  [29, 690, 1108, 0, 36, 30],

  // Central Spine (30–40)
  [30, 760, 1062, -42, 68, 36],
  [31, 810, 998, -68, 70, 36],
  [32, 836, 918, -84, 70, 36],
  [33, 842, 834, -90, 74, 36],
  [34, 882, 744, 0, 76, 38],
  [35, 902, 818, 76, 68, 36],
  [36, 932, 892, 56, 68, 36],
  [37, 986, 952, 36, 68, 36],
  [38, 1056, 992, 22, 68, 36],
  [39, 1132, 1014, 12, 68, 36],
  [40, 1218, 1024, 6, 86, 38],

  // East Craft Oval Ring (41–52)
  [41, 1198, 916, 12, 58, 34],
  [42, 1126, 904, 18, 60, 34],
  [43, 1058, 872, 42, 60, 34],
  [44, 1012, 814, 68, 60, 34],
  [45, 998, 744, 86, 60, 34],
  [46, 1008, 676, -66, 60, 34],
  [47, 1060, 622, -26, 60, 34],
  [48, 1132, 616, 0, 62, 34],
  [49, 1206, 646, 38, 60, 34],
  [50, 1244, 712, 74, 60, 34],
  [51, 1250, 784, 90, 60, 34],
  [52, 1246, 856, 86, 60, 34],

  // Northeast Gate & East Edge (53–56, 60)
  [53, 976, 548, -38, 60, 34],
  [54, 1034, 508, -30, 60, 34],
  [55, 1098, 476, -22, 60, 34],
  [56, 1304, 594, 82, 84, 34],
  [60, 1760, 756, -28, 52, 34],
]

export interface SlotGeometry {
  path: string
  /** sensor node */
  node: [number, number]
  /** label chip anchor */
  label: [number, number]
  labelAlign: 'left' | 'right' | 'center'
  /** offset applied per extra corridor sharing this slot: [pathDx, pathDy, labelDx, labelDy] */
  stack: [number, number, number, number]
  /** direction keywords matching the path's drawn direction */
  forward: string[]
  /** fade animated flow from the outside end toward the map interior */
  flowFade?: { from: [number, number]; to: [number, number] }
  flowToCenter?: boolean
  entrance: string
}

export const SLOTS: Record<Exclude<MapSlot, 'ambient'>, SlotGeometry> = {
  'northwest-entrance': {
    path: 'M185 245 L356 352 L488 434 L574 488 L646 556',
    node: [335.5, 339.5],
    label: [148, 535],
    labelAlign: 'left',
    stack: [22, -26, 0, 62],
    forward: ['east', 'south', 'in'],
    flowFade: { from: [185, 245], to: [646, 556] },
    flowToCenter: true,
    entrance: 'Northwest Entrance (Kauppakatu)',
  },
  'northeast-entrance': {
    path: 'M1194 422 L1162 505 Q1135 552 1065 582',
    node: [1178, 463.5],
    label: [1120, 635],
    labelAlign: 'center',
    stack: [0, -26, 210, 0],
    forward: ['west', 'south', 'in'],
    flowFade: { from: [1194, 422], to: [1065, 582] },
    flowToCenter: true,
    entrance: 'Northeast Entrance (Vanha kirkko)',
  },
  'north-bike': {
    path: 'M1300 416 L1180 412 Q1065 402 968 374 Q890 350 800 336',
    node: [960, 374],
    label: [930, 300],
    labelAlign: 'center',
    stack: [0, -24, -220, 0],
    forward: ['west'],
    entrance: 'North cycle lane',
  },
  'southeast-entrance': {
    path: 'M1850 1170 L1650 1094 Q1520 1086 1355 1076 Q1295 1055 1280 975',
    node: [1706, 1115.3],
    label: [1655, 1020],
    labelAlign: 'right',
    stack: [0, 0, -230, 0],
    forward: ['east'],
    flowFade: { from: [1850, 1170], to: [1280, 975] },
    flowToCenter: true,
    entrance: 'Southeast Entrance (Hämeenkatu / Teatteri)',
  },
  'southwest-entrance': {
    path: 'M96 1083 L295 958 L412 868',
    node: [275.1, 970.5],
    label: [342, 1028],
    labelAlign: 'left',
    stack: [0, 26, 0, -62],
    forward: ['east', 'north', 'in'],
    flowFade: { from: [96, 1083], to: [412, 868] },
    flowToCenter: true,
    entrance: 'Southwest Entrance (Raatihuone)',
  },
  'south-bike': {
    path: 'M640 1192 L1000 1192 Q1150 1192 1300 1192 L1680 1192',
    node: [1500, 1192],
    label: [1520, 1112],
    labelAlign: 'center',
    stack: [0, 0, -230, -60],
    forward: ['east'],
    entrance: 'Hämeenkatu cycle lane',
  },
  'center-plaza': {
    path: 'M655 636 L810 636 L960 622',
    node: [810, 636],
    label: [810, 682],
    labelAlign: 'center',
    stack: [0, 26, 0, 62],
    forward: ['east'],
    entrance: 'Central aisle',
  },
}

export const ENTRANCES = [
  { id: 'northwest', x: 335.5, y: 339.5, label: 'Northwest Entrance', slot: 'northwest-entrance', labelDx: 0, labelDy: 38 },
  { id: 'northeast', x: 1178, y: 463.5, label: 'Northeast Entrance', slot: 'northeast-entrance', labelDx: 10, labelDy: 42 },
  { id: 'southwest', x: 275.1, y: 970.5, label: 'Southwest Entrance', slot: 'southwest-entrance', labelDx: 0, labelDy: 56 },
  { id: 'southeast', x: 1706, y: 1115.3, label: 'Southeast Entrance', slot: 'southeast-entrance', labelDx: -90, labelDy: -28 },
] as const

export const ROBOT = {
  holdPoint: [1425, 496] as [number, number],
  // Follows real open aisles: HUOLTOALUE → Northeast gate → Central plaza south of Donut Café → NW Kauppakatu avenue
  planned: 'M1425 496 L1265 496 L1155 556 L960 618 L735 636 L635 548 L500 442 L356 352',
  // Follows southern service lane: HUOLTOALUE → between Stall 56 & Glögi → south of Stall 40/Sauna/28 → west perimeter → NW
  alternative: 'M1425 496 L1344 525 L1344 890 L1320 1094 L1210 1138 L180 1138 L180 320 L282 308 L356 352',
  plannedCrosses: ['northeast-entrance', 'north-bike', 'center-plaza', 'northwest-entrance'] as MapSlot[],
  alternativeCrosses: ['southeast-entrance', 'southwest-entrance', 'south-bike'] as MapSlot[],
}
