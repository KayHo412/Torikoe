// Coordinates use the attached Joulutori PDF's pixel space (≈1950×1240),
// so stalls and landmarks line up with the official market map.
import type { MapSlot } from '../../api/types'

export const VIEWBOX = { x: 40, y: 236, w: 1870, h: 1054 }

export const toPct = (x: number, y: number) => ({
  left: `${((x - VIEWBOX.x) / VIEWBOX.w) * 100}%`,
  top: `${((y - VIEWBOX.y) / VIEWBOX.h) * 100}%`,
})

export const SQUARE_PATH = 'M115 305 L630 305 Q850 440 1100 475 L1800 475 L1800 1150 L115 1150 Z'

// [number, cx, cy, rotation, w, h]
export const STALLS: Array<[number, number, number, number, number?, number?]> = [
  [1, 405, 322, -30], [2, 468, 357, -30], [3, 550, 402, -35, 100, 54], [4, 650, 488, -30, 42, 32],
  [5, 340, 417, -30], [6, 398, 455, -30], [7, 455, 489, -30], [8, 530, 527, -32, 96, 46],
  [9, 578, 607, -52, 96, 54], [10, 485, 582, -30], [11, 375, 570, -15, 92, 44], [12, 295, 642, -65, 96, 46],
  [13, 272, 752, -87, 96, 44], [14, 682, 727, 0, 104, 50], [15, 590, 760, -45], [16, 550, 819, -52],
  [17, 522, 882, -75], [18, 515, 952, -82], [19, 570, 1012, -10], [20, 645, 997, 32], [21, 692, 937, -70],
  [22, 705, 869, -90], [23, 705, 802, -90], [24, 398, 955, -80], [25, 418, 1022, -70], [26, 464, 1080, -40],
  [27, 525, 1118, -10], [28, 595, 1125, 0], [29, 695, 1122, 0, 36, 30], [30, 762, 1062, -32], [31, 815, 997, -65, 86, 46],
  [32, 840, 910, -85], [33, 846, 819, -90], [34, 885, 739, 0], [35, 906, 802, -75], [36, 938, 877, -55],
  [37, 993, 940, -35], [38, 1053, 977, -25], [39, 1120, 1002, -15], [40, 1208, 1017, -5, 100, 44],
  [41, 1213, 894, -80], [42, 1145, 884, -30], [43, 1082, 852, -45], [44, 1040, 807, -55], [45, 1017, 754, -75],
  [46, 1012, 690, -110], [47, 1055, 635, -40], [48, 1126, 613, 0], [49, 1196, 652, 40], [50, 1221, 708, 70],
  [51, 1228, 768, 90], [52, 1226, 836, 90], [53, 987, 540, -40], [54, 1033, 509, -30], [55, 1087, 485, -20],
  [56, 1295, 595, -75, 100, 44], [60, 1776, 767, -30, 54, 40],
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
    path: 'M150 250 L320 330 L450 422 L560 480 L642 548',
    node: [320, 330],
    label: [80, 440],
    labelAlign: 'left',
    stack: [22, -26, 0, 62],
    forward: ['east', 'south', 'in'],
    flowFade: { from: [150, 250], to: [642, 548] },
    flowToCenter: true,
    entrance: 'Northwest Entrance (Kauppakatu)',
  },
  'northeast-entrance': {
    path: 'M1200 400 L1170 500 1000 590',
    node: [1180, 465],
    label: [1180, 365],
    labelAlign: 'center',
    stack: [0, -26, 210, 0],
    forward: ['west', 'south', 'in'],
    flowFade: { from: [1390, 410], to: [1160, 575] },
    flowToCenter: true,
    entrance: 'Northeast Entrance (Vanha kirkko)',
  },
  'north-bike': {
    path: 'M1300 436 L1180 432 Q1065 422 968 394 Q890 370 800 356',
    node: [960, 394],
    label: [930, 312],
    labelAlign: 'center',
    stack: [0, -24, -220, 0],
    forward: ['west'],
    entrance: 'North cycle lane',
  },
  'southeast-entrance': {
    path: 'M1800 1150 C1735 1100 1660 1050 1595 1000 C1550 950 1370 950 1210 950 Q1170 945 1132 940 Q1096 928 1066 913 Q1035 895 1015 873 Q990 846 978 818',
    node: [1710, 1085],
    label: [1520, 1112],
    labelAlign: 'center',
    stack: [0, 0, -230, 0],
    forward: ['east'],
    flowFade: { from: [1800, 1150], to: [978, 818] },
    flowToCenter: true,
    entrance: 'Southeast Entrance (Hämeenkatu / Teatteri)',
  },
  'southwest-entrance': {
    path: 'M115 1150 L380 860',
    node: [300, 950],
    label: [115, 1000],
    labelAlign: 'left',
    stack: [0, 26, 0, -62],
    forward: ['east', 'north', 'in'],
    flowFade: { from: [115, 1150], to: [500, 785] },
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
    path: 'M640 668 L800 668 L960 690',
    node: [800, 668],
    label: [800, 712],
    labelAlign: 'center',
    stack: [0, 26, 0, 62],
    forward: ['east'],
    entrance: 'Central aisle',
  },
}

export const ENTRANCES = [
  { id: 'northwest', x: 330, y: 300, label: 'Northwest Entrance', slot: 'northwest-entrance', labelDx: 0, labelDy: -28 },
  { id: 'northeast', x: 1180, y: 465, label: 'Northeast Entrance', slot: 'northeast-entrance', labelDx: 20, labelDy: -30 },
  { id: 'southwest', x: 300, y: 950, label: 'Southwest Entrance', slot: 'southwest-entrance', labelDx: -45, labelDy: 42 },
  { id: 'southeast', x: 1710, y: 1085, label: 'Southeast Entrance', slot: 'southeast-entrance', labelDx: -60, labelDy: -28 },
] as const

export const ROBOT = {
  holdPoint: [1400, 525] as [number, number],
  planned: 'M1400 525 L1300 470 L1180 465 Q1060 442 965 446 L720 422 L655 468 L642 548 L560 480 L450 422 L330 345',
  alternative: 'M1400 525 L1320 600 L1318 1140 L150 1140 L150 430 L330 345',
  plannedCrosses: ['northeast-entrance', 'north-bike', 'center-plaza', 'northwest-entrance'] as MapSlot[],
  alternativeCrosses: ['southeast-entrance', 'southwest-entrance', 'south-bike'] as MapSlot[],
}
