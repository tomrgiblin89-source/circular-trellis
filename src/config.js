// All dimensions in inches unless noted. Plan angles in degrees, CCW seen from above.
// Names: the PATIO is the paved circle; COLUMNS carry the CIRCULAR BEAM; the radial
// trellis members are SPOKES.
export const SPEC = {
  colR: 123,                // columns stand on the centre of the 18" rubble band (20'-6" dia to column centerline)
  nCols: 5,
  colAngle0: 0,             // plan angle of column C0 (the firepit column)
  colTop: 100,              // underside of circular beam
  beam: { size: 4, bottom: 100, top: 104 },          // 4x4 steel circular beam, top at 104"
  members: { count: 30, len: 42, w: 1.5, h: 5.5 },   // 30 spokes @ 25.8" o.c. measured at the beam
  ledInset: 4,              // pin LEDs 4" in from each end of every spoke
  brickR: 114,              // brown 4x8 brick herringbone out to 9'-6" radius
  stoneR: 132,              // 18" rubble stone band (9'-6" to 11'-0" radius)
  // 7' counter on the near side of the far-right column (C1, 72 deg), abutting it; back flush with the patio edge
  counter: { startDeg: 27.25, spanDeg: 41.49, rIn: 101, rOut: 131, height: 36 },
  firepit: { r: 48, deg: 0, od: 36 },   // on C0's radial (one column clockwise from the grill column)
  // six Adirondacks around the pit, opened toward the grill so the cook has room; C0 falls in a gap
  adk: { dc: 56, angles: [29.4, 116.0, 161.1, 223.7, 272.1, 340.5] },
  // 60" table for six, rotated counter-clockwise until it meets sidewalk C's entry
  table: { r: 57.8, deg: 190.4, d: 60, chairOffset: 7, psi: 60 },
  walks: {
    A: { deg: 252, width: 46, len: 360 },                 // between C3 and C4 (left forefront)
    B: { deg: 324, width: 48, len: 528 },                 // between C4 and C0 (forefront), 44' straight
    C: { deg: 204, width: 36, len: 720, turnR: 600 },     // beside C3 on its back side, 50' radius bearing left
  },
};

export function colAngles() {
  return Array.from({ length: SPEC.nCols }, (_, k) => SPEC.colAngle0 + k * 360 / SPEC.nCols);
}
export function memberAngles() {
  return Array.from({ length: SPEC.members.count }, (_, k) => k * 360 / SPEC.members.count);
}
