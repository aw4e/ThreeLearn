export function meteorPose(age: number, wait: number) {
  const left = (1 - Math.min(1, age / wait)) ** 1.6
  return { lift: left * 12, dx: -left * 6 }
}
