import Stats from '@/components/gymstats/ExerciseStats.vue'

jest.mock('vue-chartjs', () => ({ Bar: {} }))
jest.mock('chart.js', () => ({ Chart: { register: jest.fn() } }))

test('Stats waits for each response and stops scheduling on tab change', async () => {
  jest.useFakeTimers()
  try {
    let finish
    const vm = {
      ...Stats.data(),
      refreshAverageSetDurationData: jest.fn(),
      loadGroup: jest.fn(() => new Promise((resolve) => (finish = resolve))),
    }
    const loading = Stats.mounted.call(vm)
    await Promise.resolve()
    expect(vm.loadGroup).not.toHaveBeenCalled()
    jest.advanceTimersByTime(400)
    await Promise.resolve()
    jest.advanceTimersByTime(2000)
    expect(vm.loadGroup).toHaveBeenCalledTimes(1)
    finish({ failed: true })
    await Promise.resolve()
    expect(vm.groups).toHaveLength(1)
    jest.advanceTimersByTime(400)
    await Promise.resolve()
    expect(vm.loadGroup).toHaveBeenCalledTimes(2)
    Stats.beforeDestroy.call(vm)
    finish({ exercises: [] })
    await loading
    expect(vm.loadGroup).toHaveBeenCalledTimes(2)
  } finally {
    jest.useRealTimers()
  }
})
