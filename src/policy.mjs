// Synthetic teaching rules. Actions are recommendations, not side effects.
const valid = x => Number.isSafeInteger(x) && x >= 0;

export function shipment({ authorized, scanAgeHours, overdue, dispute }) {
  if (authorized !== true) return 'VERIFY';
  if (dispute !== false || overdue !== false) return 'REVIEW';
  if (!valid(scanAgeHours)) return 'CHECK_DATA';
  return scanAgeHours >= 72 ? 'REVIEW' : 'DRAFT';
}

export function stock({ free, daily, inbound, arrivalDay }) {
  if (![free, daily, inbound, arrivalDay].every(valid)) return 'CHECK_DATA';
  const demand = daily * 7;
  const supply = free + (arrivalDay <= 7 ? inbound : 0);
  if (![demand, supply].every(valid)) return 'CHECK_DATA';
  if (free < daily * Math.min(arrivalDay, 7)) return 'EARLY_GAP';
  return supply < demand ? 'GAP' : 'COVERED';
}
