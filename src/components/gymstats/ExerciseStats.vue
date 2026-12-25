<template>
  <v-container>
    <v-divider :thickness="3" color="#54ab80"></v-divider>
    <v-row>
      <v-col>
        <Bar
          v-if="loaded"
          id="avg-set-duration-chart"
          :options="chartOptions"
          :data="chartData"
        />
      </v-col>
    </v-row>
    <v-divider :thickness="3" color="#54ab80"></v-divider>
    <section class="mt-5 text-left">
      <h3 class="text-h6">Most trained exercises</h3>
      <p class="text-body-2 text--secondary">
        Top 10 exercises by share of each muscle group’s logged exercises.
      </p>
      <v-progress-linear v-if="loadingGroups" indeterminate color="cyan" />
      <v-row v-if="groups.length" dense>
        <v-col v-for="group in groups" :key="group.id" cols="12" sm="6" lg="4">
          <v-card outlined class="pa-4" height="100%">
            <h4 class="text-subtitle-1 font-weight-bold">{{ group.name }}</h4>
            <div v-if="group.failed" class="text-body-2">
              Couldn’t load exercises.
              <v-btn
                text
                small
                color="primary"
                :loading="group.retrying"
                :disabled="loadingGroups || groups.some((item) => item.retrying)"
                @click="retryGroup(group)"
              >
                Retry
              </v-btn>
            </div>
            <div
              v-for="exercise in group.exercises"
              :key="exercise.id"
              class="mt-3"
            >
              <div class="d-flex justify-space-between text-body-2 mb-1">
                <span class="exercise-name">{{ exercise.name }}</span>
                <strong class="ml-3">{{ exercise.percentage }}%</strong>
              </div>
              <v-progress-linear
                :value="exercise.percentage"
                color="cyan"
                rounded
              />
            </div>
          </v-card>
        </v-col>
      </v-row>
      <p v-else-if="!loadingGroups">No exercises logged yet.</p>
    </section>
  </v-container>
</template>

<script>
import axios from 'axios'
import GymStatsData from '@/gymstats'
import { topExercises } from '@/gymstats/topExercises'
import { Bar } from 'vue-chartjs'
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  BarElement,
  CategoryScale,
  LinearScale,
} from 'chart.js'

ChartJS.register(Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale)

export default {
  name: 'ExerciseStats',
  components: { Bar },

  data: function () {
    return {
      loaded: false,
      loadingGroups: true,
      groups: [],
      chartData: null,
      chartOptions: {
        responsive: true,
      },
    }
  },

  async mounted() {
    await this.refreshAverageSetDurationData()
    for (const group of GymStatsData.muscleGroups) {
      // Each GET can also trigger a preflight. Space out even fast responses.
      if (this.stopped) return
      await new Promise((resolve) => setTimeout(resolve, 400))
      if (this.stopped) return
      const result = await this.loadGroup(group)
      if (result.failed || result.exercises.length) this.groups.push(result)
    }
    this.loadingGroups = false
  },

  beforeDestroy() {
    this.stopped = true
  },

  methods: {
    async retryGroup(group) {
      group.retrying = true
      const result = await this.loadGroup(group)
      const index = this.groups.indexOf(group)
      if (result.failed || result.exercises.length) {
        this.groups.splice(index, 1, result)
      } else {
        this.groups.splice(index, 1)
      }
    },
    async loadGroup({ id, name }) {
      try {
        const { data } = await axios.get(
          process.env.VUE_APP_API_ENDPOINT +
            `/gymstats/group/${id}/percentages?only_prod=true&exclude_testing_data=true`,
          { headers: { 'X-SERJ-TOKEN': this.getCookie('sessionkolacic') } }
        )
        return { id, name, exercises: topExercises(data) }
      } catch (err) {
        console.error(err)
        return { id, name, failed: true, retrying: false }
      }
    },
    refreshAverageSetDurationData() {
      const vm = this
      return axios
        .get(
          process.env.VUE_APP_API_ENDPOINT +
            `/gymstats/sets/avgduration?only_prod=true&exclude_testing_data=true`,
          {
            headers: {
              'X-SERJ-TOKEN': this.getCookie('sessionkolacic'),
            },
          }
        )
        .then((response) => {
          if (response === null || response.data === null) {
            console.error('avg set duration: response is null')
            return
          }

          vm.loaded = true

          // response.data.durationPerDay values represent duration in nanoseconds, let's convert them to seconds
          const dayLabels = []
          const durationPerDayMinutes = []
          const backgroundColors = []
          Object.keys(response.data.durationPerDay).forEach((key) => {
            const dayOnly = key.split('T')[0]
            const durationInMinutes =
              response.data.durationPerDay[key] / 1000000000 / 60
            durationPerDayMinutes.push(durationInMinutes)
            dayLabels.push(dayOnly)

            // Calculate color based on duration
            const hue =
              180 *
              (1 -
                Math.min(Math.max((durationInMinutes - 1.5) / (3 - 1.8), 0), 1))
            backgroundColors.push(['hsl(', hue, ',100%,50%)'].join(''))
          })

          vm.chartData = {
            labels: dayLabels,
            datasets: [
              {
                label: `Duration [avg total ${
                  response.data.duration / 1000000000 / 60
                } min]`,
                backgroundColor: backgroundColors,
                data: durationPerDayMinutes,
              },
            ],
          }
        })
        .catch((err) => {
          console.error(err)
        })
    },
  },
}
</script>

<style scoped>
.exercise-name {
  overflow-wrap: anywhere;
}
</style>
