import { topExercises } from '@/gymstats/topExercises'

test('ranks the top three by share and breaks ties alphabetically', () => {
  const result = topExercises({
    row: { exerciseName: 'Row', percentage: 20 },
    chin: { exerciseName: 'Chin up', percentage: 20 },
    pull: { exerciseName: 'Pull up', percentage: 55.25 },
    other: { exerciseName: 'Other', percentage: 4.75 },
  })
  expect(result.map((item) => item.id)).toEqual(['pull', 'chin', 'row'])
  expect(result[0].percentage).toBe(55.25)
})

test('omits unused exercises and empty groups', () => {
  expect(topExercises({})).toEqual([])
  expect(topExercises({ row: { exerciseName: 'Row', percentage: 0 } })).toEqual(
    []
  )
})
