/** The best value in a row, only when every creator has one of the same kind: never an estimate beside a quoted rate. */
export function bestIndex(values: (number | null)[], best: "high" | "low", sameKind = true): number | null {
  if (!sameKind || values.length < 2 || values.some((v) => v == null)) return null;
  const nums = values as number[];
  const target = best === "high" ? Math.max(...nums) : Math.min(...nums);
  return nums.filter((v) => v === target).length === 1 ? nums.indexOf(target) : null;
}
