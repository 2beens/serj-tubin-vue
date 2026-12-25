export function topExercises(distribution) {
  return Object.entries(distribution)
    .map(([id, { exerciseName, percentage }]) => ({
      id,
      name: exerciseName || id,
      percentage,
    }))
    .filter((exercise) => exercise.percentage > 0)
    .sort((a, b) => b.percentage - a.percentage || a.name.localeCompare(b.name))
    .slice(0, 10)
}
