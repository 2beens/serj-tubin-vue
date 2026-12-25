import { topExercises } from '@/gymstats/topExercises'

test('ranks exercises by share and breaks ties alphabetically', () => {
  const result = topExercises({
    row: { exerciseName: 'Row', percentage: 20 },
    chin: { exerciseName: 'Chin up', percentage: 20 },
    pull: { exerciseName: 'Pull up', percentage: 55.25 },
    other: { exerciseName: 'Other', percentage: 4.75 },
  })
  expect(result.map((item) => item.id)).toEqual([
    'pull',
    'chin',
    'row',
    'other',
  ])
  expect(result[0].percentage).toBe(55.25)
})

test('keeps only the ten highest shares', () => {
  const distribution = {}
  for (let i = 1; i <= 11; i++) {
    distribution[i] = { percentage: i }
  }
  const result = topExercises(distribution)
  expect(result).toHaveLength(10)
  expect(result[0].percentage).toBe(11)
  expect(result[9].percentage).toBe(2)
})

test('omits unused exercises and empty groups', () => {
  expect(topExercises({})).toEqual([])
  expect(topExercises({ row: { exerciseName: 'Row', percentage: 0 } })).toEqual(
    []
  )
})
