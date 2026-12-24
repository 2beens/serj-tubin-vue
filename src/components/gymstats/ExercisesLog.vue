<template>
  <v-container>
    <v-row v-if="$vuetify.breakpoint.mdAndUp">
      <v-col cols="2">
        <v-text-field
          :dark="$vuetify.theme.dark"
          style="margin-top: 30px; margin-left: 15px"
          v-model="itemsPerPageInput"
          label="Items per page"
          type="number"
          min="1"
          step="5"
          outlined
          dense
          @change="onItemsPerPageChange"
        />
      </v-col>
      <v-col cols="2">
        <v-checkbox
          v-model="showTable"
          label="Show table"
          :dark="$vuetify.theme.dark"
          class="mt-4"
          @change="onShowTableChange"
        ></v-checkbox>
      </v-col>
      <v-col cols="6">
        <v-pagination
          style="margin-top: 30px; margin-bottom: 15px"
          v-if="stats && stats.length > 0"
          v-model="page"
          :length="paginationLen"
          :total-visible="$vuetify.breakpoint.mdAndUp ? '8' : '3'"
          @input="onPageChange"
        />
      </v-col>
      <v-col cols="2">
        <AddExercise
          @exercise-added="onExerciseQueued"
          style="margin-top: 30px; margin-right: 40px"
        />
      </v-col>
    </v-row>

    <!-- v-else - next three rows for small devices -->
    <!------------------------------------------------->
    <v-row v-if="$vuetify.breakpoint.smAndDown">
      <v-col cols="7" style="padding: 0%">
        <v-text-field
          :dark="$vuetify.theme.dark"
          style="margin-right: 20%; margin-left: 20%; margin-top: 10px"
          v-model="itemsPerPageInput"
          label="Items per page"
          type="number"
          min="1"
          step="5"
          outlined
          dense
          @change="onItemsPerPageChange"
        />
      </v-col>
      <v-col cols="5" style="padding: 0%">
        <v-checkbox
          v-model="showTable"
          label="Show table"
          :dark="$vuetify.theme.dark"
          @change="onShowTableChange"
        ></v-checkbox>
      </v-col>
    </v-row>
    <v-row v-if="$vuetify.breakpoint.smAndDown">
      <v-col>
        <v-pagination
          v-if="stats && stats.length > 0"
          style="margin-top: -20px"
          v-model="page"
          :length="paginationLen"
          :total-visible="6"
          @input="onPageChange"
        />
      </v-col>
    </v-row>
    <v-row v-if="$vuetify.breakpoint.smAndDown">
      <v-col>
        <AddExercise
          @exercise-added="onExerciseQueued"
          style="margin-bottom: 0px"
        />
      </v-col>
    </v-row>

    <!-- Time elapsed since last exercise - Mobile only -->
    <v-row v-if="$vuetify.breakpoint.smAndDown && lastExerciseTime">
      <v-col>
        <v-card
          :dark="$vuetify.theme.dark"
          color="blue darken-2"
          class="mx-2 mb-3 mt-0"
          style="border-radius: 8px"
        >
          <v-card-text class="text-center py-2">
            <v-icon small class="mr-2">mdi-clock-outline</v-icon>
            <span class="text-body-2">
              {{ timeElapsedText }}
            </span>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
    <!------------------------------------------------->

    <v-row v-if="loadingData">
      <v-col>
        <v-skeleton-loader type="sentences"></v-skeleton-loader>
        <v-skeleton-loader type="table-heading"></v-skeleton-loader>
        <v-skeleton-loader type="table-tbody"></v-skeleton-loader>
      </v-col>
    </v-row>
    <div v-else-if="showTable">
      <template>
        <v-data-table
          id="data-table"
          :headers="headers"
          :items="stats"
          :items-per-page="itemsPerPage"
          :dark="$vuetify.theme.dark"
          hide-default-footer
          disable-pagination
          class="elevation-1"
        >
          <template #[`item.id`]="{ item }">
            <span v-if="item.local">—</span>
            <span v-else>{{ item.id }}</span>
          </template>
          <!-- EXERCISE ID -->
          <template #[`item.exerciseId`]="{ item }">
            <v-edit-dialog
              :return-value.sync="item.exerciseId"
              @save="saveExercise(item)"
            >
              {{ item.exerciseId }}
              <template #input>
                <v-text-field
                  v-model="item.exerciseId"
                  label="Edit"
                  single-line
                ></v-text-field>
              </template>
            </v-edit-dialog>
          </template>
          <!-- EXERCISE NAME (not editable) -->
          <template #[`item.exerciseName`]="{ item }">
            {{ item.exerciseName }}
            <v-chip
              v-if="item.pending"
              x-small
              color="orange darken-2"
              class="ml-1"
              dark
            >
              pending
            </v-chip>
            <v-chip
              v-else-if="item.failed"
              x-small
              color="red darken-2"
              class="ml-1"
              dark
            >
              failed
            </v-chip>
          </template>
          <!-- MUSCLE GROUP -->
          <template #[`item.muscleGroup`]="{ item }">
            <v-edit-dialog
              :return-value.sync="item.muscleGroup"
              @save="saveExercise(item)"
            >
              <v-chip :color="getMuscleGroupColor(item.muscleGroup)" dark>
                {{ item.muscleGroup }}
              </v-chip>
              <template #input>
                <v-text-field
                  v-model="item.muscleGroup"
                  label="Edit"
                  single-line
                ></v-text-field>
              </template>
            </v-edit-dialog>
          </template>
          <!-- KILOS -->
          <template #[`item.kilos`]="{ item }">
            <v-edit-dialog
              :return-value.sync="item.kilos"
              @save="saveExercise(item)"
            >
              <v-chip :color="getKilosColor(item.kilos)" dark>
                {{ item.kilos }}
              </v-chip>
              <template #input>
                <v-text-field
                  v-model="item.kilos"
                  label="Edit"
                  single-line
                ></v-text-field>
              </template>
            </v-edit-dialog>
          </template>
          <!-- REPS -->
          <template #[`item.reps`]="{ item }">
            <v-edit-dialog
              :return-value.sync="item.reps"
              @save="saveExercise(item)"
            >
              {{ item.reps }}
              <template #input>
                <v-text-field
                  v-model="item.reps"
                  label="Edit"
                  single-line
                ></v-text-field>
              </template>
            </v-edit-dialog>
          </template>
          <!-- CREATED AT -->
          <template #[`item.createdAt`]="{ item }">
            <v-edit-dialog
              :return-value.sync="item.createdAt"
              @save="saveExercise(item)"
            >
              {{ item.createdAt }}
              <template #input>
                <v-text-field
                  v-model="item.createdAt"
                  label="Edit"
                  single-line
                ></v-text-field>
              </template>
            </v-edit-dialog>
          </template>
          <!-- METADATA -->
          <template #[`item.metadataJson`]="{ item }">
            <v-edit-dialog
              :return-value.sync="item.metadataJson"
              @save="saveExercise(item)"
            >
              {{ item.metadataJson }}
              <template #input>
                <v-text-field
                  v-model="item.metadataJson"
                  label="Edit"
                  single-line
                ></v-text-field>
              </template>
            </v-edit-dialog>
          </template>
          <template #[`item.isTesting`]="{ item }">
            <v-chip :color="item.isTesting === 'yes' ? 'gray' : 'green'" dark>
              {{ item.isTesting }}
            </v-chip>
          </template>
          <template #[`item.actions`]="{ item }">
            <v-icon small class="mr-2" @click="editExercise(item)">
              mdi-pencil
            </v-icon>
            <v-icon small @click="deleteExercise(item)">mdi-delete</v-icon>
          </template>
        </v-data-table>
      </template>
    </div>
    <div
      v-else
      style="text-align: left"
      :class="
        $vuetify.theme.dark
          ? 'exercises-log-list theme--dark'
          : 'exercises-log-list theme--light'
      "
    >
      <!-- used for small devices, ability to show exercises log in a simple list instead of a table -->
      <!-- tap does nothing; long-press opens edit modal -->
      <v-list :dark="$vuetify.theme.dark" dense style="border-radius: 5px">
        <template v-for="(exercise, index) in stats">
          <v-divider
            v-if="index > 0"
            :key="`div-${exercise.idempotencyKey || exercise.id}`"
            :dark="$vuetify.theme.dark"
            class="ma-0"
          ></v-divider>
          <v-list-item
            :key="exercise.idempotencyKey || exercise.id"
            :class="{
              'exercises-log-item--long-press':
                longPressExerciseId === exercise.id,
            }"
            class="exercises-log-item"
            @touchstart="onListTouchStart($event, exercise)"
            @touchend="onListTouchEnd($event)"
            @touchmove="onListTouchEnd($event)"
            @touchcancel="onListTouchEnd($event)"
            @contextmenu.prevent="onListContextMenu($event, exercise)"
          >
            <div
              v-show="longPressExerciseId === exercise.id"
              class="exercises-log-item__progress"
              aria-hidden="true"
            />
            <v-list-item-icon class="exercises-log-item__badge">
              <v-chip
                :color="getColorFromName(exercise.exerciseName)"
                :style="{
                  color: getTextColor(getColorFromName(exercise.exerciseName)),
                }"
                small
                class="mt-2"
              >
                {{ index + 1 }}
              </v-chip>
            </v-list-item-icon>
            <v-list-item-content>
              <v-list-item-title>
                {{ exercise.exerciseName }}
                <v-chip
                  v-if="exercise.pending"
                  x-small
                  color="orange darken-2"
                  class="ml-1"
                  dark
                >
                  pending
                </v-chip>
                <v-chip
                  v-else-if="exercise.failed"
                  x-small
                  color="red darken-2"
                  class="ml-1"
                  dark
                >
                  failed
                </v-chip>
              </v-list-item-title>
              <v-list-item-subtitle style="font-size: 0.8em; color: blue">
                {{ new Date(exercise.createdAt).toLocaleString() }}
              </v-list-item-subtitle>
              <v-list-item-subtitle>
                {{ muscleGroupToText[exercise.muscleGroup] }}
                <v-chip small color="blue lighten-1">
                  {{ exercise.kilos }} kg
                </v-chip>
                <v-chip small color="blue lighten-4" text-color="black">
                  {{ exercise.reps }} reps
                </v-chip>
              </v-list-item-subtitle>
            </v-list-item-content>
          </v-list-item>
        </template>
      </v-list>
    </div>

    <EditExercise
      v-model="editDialogVisible"
      :exercise="exerciseToEdit"
      @save="saveExercise"
      @delete="onEditDelete"
    />

    <v-snackbar v-model="showSnackbar">
      {{ snackbarText }}
      <template #action="{ attrs }">
        <v-btn color="pink" text v-bind="attrs" @click="showSnackbar = false">
          Close
        </v-btn>
      </template>
    </v-snackbar>
  </v-container>
</template>

<style scoped>
#data-table {
  padding: 20px;
  margin-bottom: 100px;
  background: #26c6da;
}

#data-table.theme--dark {
  background: #2a3441;
}

.exercises-log-item {
  position: relative;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
}

.exercises-log-item__badge {
  margin-right: 12px;
  min-width: 36px;
}

.theme--dark .exercises-log-item--long-press {
  background: rgba(255, 255, 255, 0.06);
}

.theme--light .exercises-log-item--long-press {
  background: rgba(0, 0, 0, 0.06);
}

.exercises-log-item__progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 3px;
  background: #26c6da;
  border-radius: 0 2px 0 0;
  animation: exercises-log-progress 500ms linear forwards;
}

@keyframes exercises-log-progress {
  from {
    width: 0%;
  }
  to {
    width: 100%;
  }
}
</style>

<script scoped>
import AddExercise from '@/components/gymstats/AddExercise.vue'
import EditExercise from '@/components/gymstats/EditExercise.vue'
import GymStatsData from '@/gymstats'
import axios from 'axios'
import {
  cancelSet,
  flushOutbox,
  onOutbox,
  pendingSets,
  plainExerciseName,
  queuedMessage,
  startOutbox,
  toLogRow,
  updateSet,
} from '@/gymstats/outbox'

const LONG_PRESS_MS = 500

export default {
  name: 'ExercisesLog',
  components: {
    AddExercise,
    EditExercise,
  },

  data() {
    return {
      loadingData: false,
      page: 1,
      paginationLen: 0,
      itemsPerPageInput: String,
      itemsPerPage: 50,
      stats: [],
      currentTime: new Date(),
      timeUpdateInterval: null,
      headers: [
        {
          text: 'DB ID',
          align: 'start',
          sortable: true,
          value: 'id',
        },
        { text: 'ID', value: 'exerciseId' },
        { text: 'Name', value: 'exerciseName' },
        { text: 'Muscle Group', value: 'muscleGroup' },
        { text: 'Kilos', value: 'kilos' },
        { text: 'Reps', value: 'reps' },
        { text: 'At', value: 'createdAt' },
        { text: 'Metadata', value: 'metadataJson' },
        { text: 'IsTesting', value: 'isTesting' },
        { text: 'Actions', value: 'actions', sortable: false },
      ],
      snackbarText: '',
      showSnackbar: false,
      showTable: true,
      muscleGroupToText: GymStatsData.muscleGroupToText,
      editDialogVisible: false,
      exerciseToEdit: null,
      longPressTimer: null,
      longPressExerciseId: null,
      longPressHandled: false,
      keptSynced: [],
    }
  },

  watch: {
    '$root.loggedIn'(loggedIn) {
      if (loggedIn) {
        this.getExercises()
      }
    },
    editDialogVisible(visible) {
      if (visible) {
        this.addContextMenuSuppress()
      } else {
        this.removeContextMenuSuppress()
      }
    },
  },

  computed: {
    lastExerciseTime() {
      if (!this.stats || this.stats.length === 0) {
        return null
      }
      // Get the most recent exercise (first one since they're sorted by creation date desc)
      return new Date(this.stats[0].createdAt)
    },

    timeElapsedText() {
      if (!this.lastExerciseTime) {
        return 'No exercises recorded yet'
      }

      const diffMs = this.currentTime - this.lastExerciseTime
      const totalSeconds = Math.floor(diffMs / 1000)
      const totalMinutes = Math.floor(totalSeconds / 60)
      const totalHours = Math.floor(totalMinutes / 60)
      const totalDays = Math.floor(totalHours / 24)

      const days = totalDays
      const hours = totalHours % 24
      const minutes = totalMinutes % 60
      const seconds = totalSeconds % 60

      let timeText = 'Last exercise: '

      if (days > 0) {
        timeText += `${days}d ${hours}h ${minutes}m ${seconds}s ago`
      } else if (hours > 0) {
        timeText += `${hours}h ${minutes}m ${seconds}s ago`
      } else if (minutes > 0) {
        timeText += `${minutes}m ${seconds}s ago`
      } else {
        timeText += `${seconds}s ago`
      }

      return timeText
    },
  },

  mounted: function () {
    const storedShowTable = localStorage.getItem('showExercisesLogTable')
    if (storedShowTable) {
      this.showTable = storedShowTable === 'true'
    }
    this.bindOutbox()
    this.getExercises()
    this.startTimeUpdater()
  },

  beforeDestroy() {
    this.stopTimeUpdater()
    this.removeContextMenuSuppress()
    if (this.unsubscribeOutbox) this.unsubscribeOutbox()
  },

  methods: {
    bindOutbox() {
      const endpoint = process.env.VUE_APP_API_ENDPOINT
      const headers = () => ({
        'X-SERJ-TOKEN': this.getCookie('sessionkolacic'),
        'Content-Type': 'application/json',
      })
      const opts = () => ({ headers: headers(), timeout: 10000 })
      startOutbox({
        post: (payload) =>
          axios
            .post(`${endpoint}/gymstats`, payload, opts())
            .then((response) => {
              if (!response || !response.data || !response.data.id) {
                throw new Error('empty response')
              }
              return response.data
            }),
        put: (body) =>
          axios.put(`${endpoint}/gymstats`, body, opts()).then((response) => {
            if (!response || !response.data) throw new Error('empty response')
            return response.data
          }),
        del: (id) =>
          axios
            .delete(`${endpoint}/gymstats/${id}`, opts())
            .then((response) => {
              if (!response || !response.data) throw new Error('empty response')
              return response.data
            }),
      })
      this.unsubscribeOutbox = onOutbox((event) => this.onOutboxEvent(event))
    },

    onOutboxEvent(event) {
      if (event.type === 'synced') {
        const row = this.stats.find((item) => item.idempotencyKey === event.key)
        if (row) {
          this.keptSynced = this.keptSynced.filter(
            (item) => item.idempotencyKey !== event.key
          )
          this.keptSynced.push({
            ...row,
            id: event.id,
            local: false,
            pending: false,
            failed: false,
            kept: true,
            createdAt: event.createdAt || row.createdAt,
          })
        }
        this.mergePending()
        return
      }
      if (event.type === 'dropped') {
        this.stats = this.stats.filter(
          (item) => item.idempotencyKey !== event.key
        )
        return
      }
      if (event.type === 'failed') {
        const row = this.stats.find((item) => item.idempotencyKey === event.key)
        if (row) {
          row.pending = false
          row.failed = true
        }
        this.snackbarText = `Couldn't save set: ${event.message}`
        this.showSnackbar = true
      }
    },

    onExerciseQueued(item) {
      this.mergePending()
      const added =
        this.stats.find((row) => row.idempotencyKey === item.idempotencyKey) ||
        toLogRow(item)
      this.snackbarText = queuedMessage(this.stats, added)
      this.showSnackbar = true
      flushOutbox()
    },

    mergePending() {
      const serverIds = new Set(
        this.stats.filter((row) => !row.local && !row.kept).map((row) => row.id)
      )
      this.keptSynced = this.keptSynced.filter((row) => !serverIds.has(row.id))
      const local = pendingSets().map(toLogRow)
      const rest = this.stats.filter((row) => !row.local && !row.kept)
      const kept = this.keptSynced.map((row) => ({ ...row, kept: true }))
      this.stats = [...local, ...kept, ...rest].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      )
    },

    exerciseLabel(exercise) {
      const list =
        GymStatsData.muscleGroupToExercises[exercise.muscleGroup] || []
      const found = list.find((item) => item.exerciseId === exercise.exerciseId)
      if (!found) return exercise.exerciseName || exercise.exerciseId
      return plainExerciseName(found.name, exercise.exerciseId)
    },

    startTimeUpdater() {
      // Update time every second
      this.timeUpdateInterval = setInterval(() => {
        this.currentTime = new Date()
      }, 1000)
    },

    stopTimeUpdater() {
      if (this.timeUpdateInterval) {
        clearInterval(this.timeUpdateInterval)
        this.timeUpdateInterval = null
      }
    },

    onShowTableChange() {
      localStorage.setItem('showExercisesLogTable', this.showTable)
    },

    getExercises() {
      const storedItemsPerPageInput = localStorage.getItem('itemsPerPageInput')
      if (storedItemsPerPageInput) {
        this.itemsPerPage = parseInt(storedItemsPerPageInput)
      }

      this.itemsPerPageInput = String(this.itemsPerPage)
      this.mergePending()
      if (!this.$root.loggedIn) {
        this.loadingData = false
        return
      }
      this.loadingData = !this.stats.some((row) => row.local)

      const vm = this
      axios
        .get(
          process.env.VUE_APP_API_ENDPOINT +
            `/gymstats/list/page/${vm.page}/size/${vm.itemsPerPage}`,
          {
            headers: {
              'X-SERJ-TOKEN': this.getCookie('sessionkolacic'),
            },
          }
        )
        .then((response) => {
          if (response === null || response.data === null) {
            console.error('get all urls - received null response / data')
            vm.stats = vm.stats.filter((row) => row.local || row.kept)
            return
          }
          vm.handleStatsResp(response)
        })
        .catch((error) => {
          console.log(error)
          vm.mergePending()
        })
        .finally(() => {
          vm.loadingData = false
        })
    },

    editExercise(exercise) {
      this.openEditModal(exercise)
    },

    onListTouchStart(_event, exercise) {
      this.cancelLongPress()
      this.longPressHandled = false
      this.longPressExerciseId = exercise.id
      this.longPressTimer = setTimeout(() => {
        this.longPressTimer = null
        this.longPressExerciseId = null
        this.longPressHandled = true
        this.exerciseToEdit = exercise
        this.editDialogVisible = true
      }, LONG_PRESS_MS)
    },

    onListTouchEnd(event) {
      if (this.longPressHandled && event) {
        event.preventDefault()
        event.stopPropagation()
        this.longPressHandled = false
      }
      this.longPressExerciseId = null
      this.cancelLongPress()
    },

    cancelLongPress() {
      if (this.longPressTimer) {
        clearTimeout(this.longPressTimer)
        this.longPressTimer = null
      }
    },

    onListContextMenu(event, exercise) {
      event.preventDefault()
      this.openEditModal(exercise)
    },

    addContextMenuSuppress() {
      this._contextMenuHandler = (e) => {
        e.preventDefault()
        e.stopPropagation()
      }
      document.addEventListener('contextmenu', this._contextMenuHandler, true)
    },

    removeContextMenuSuppress() {
      if (this._contextMenuHandler) {
        document.removeEventListener(
          'contextmenu',
          this._contextMenuHandler,
          true
        )
        this._contextMenuHandler = null
      }
    },

    openEditModal(exercise) {
      this.exerciseToEdit = exercise
      this.editDialogVisible = true
    },

    onEditDelete(exercise) {
      this.editDialogVisible = false
      this.deleteExercise(exercise)
    },

    saveExercise(exercise) {
      let metadata
      try {
        metadata = JSON.parse(exercise.metadataJson)
      } catch (error) {
        this.snackbarText = `Invalid metadata JSON: ${error.message}`
        this.showSnackbar = true
        return
      }

      const kilos = Number(exercise.kilos)
      const reps = Number(exercise.reps)
      if (
        !Number.isInteger(kilos) ||
        kilos < 0 ||
        !Number.isInteger(reps) ||
        reps < 0
      ) {
        this.snackbarText = 'Kilos and reps must be whole numbers, zero or more'
        this.showSnackbar = true
        return
      }

      if (exercise.local) {
        updateSet(
          exercise.idempotencyKey,
          {
            muscleGroup: exercise.muscleGroup,
            exerciseId: exercise.exerciseId,
            kilos,
            reps,
            createdAt: exercise.createdAt,
            metadata,
          },
          this.exerciseLabel(exercise)
        )
        this.mergePending()
        this.snackbarText = `Queued ${exercise.exerciseId} updated`
        this.showSnackbar = true
        flushOutbox()
        return
      }

      const requestBody = {
        id: exercise.id,
        muscleGroup: exercise.muscleGroup,
        exerciseId: exercise.exerciseId,
        kilos,
        reps,
        createdAt: exercise.createdAt,
        metadata,
      }

      const vm = this
      axios
        .put(process.env.VUE_APP_API_ENDPOINT + `/gymstats`, requestBody, {
          headers: {
            'X-SERJ-TOKEN': this.getCookie('sessionkolacic'),
          },
        })
        .then((response) => {
          if (response === null || response.data === null) {
            console.error('save exercise - received null response / data')
            return
          }
          vm.getExercises()
          vm.snackbarText = `Exercise [${exercise.id}] ${exercise.exerciseId} saved`
          vm.showSnackbar = true
        })
        .catch((error) => {
          console.log(error)
          vm.snackbarText = `Error saving exercise [${exercise.id}] ${exercise.exerciseId}: ${error.message}`
          vm.showSnackbar = true
        })
    },

    deleteExercise(exercise) {
      if (exercise.local) {
        if (!confirm(`Remove queued set ${exercise.exerciseId}?`)) return
        cancelSet(exercise.idempotencyKey)
        this.mergePending()
        flushOutbox()
        this.snackbarText = `Removed queued ${exercise.exerciseId}`
        this.showSnackbar = true
        return
      }

      if (
        !confirm(
          `Are you sure you want to delete exercise: [${exercise.id}] ${exercise.exerciseId} ?`
        )
      ) {
        return
      }

      const vm = this
      axios
        .delete(process.env.VUE_APP_API_ENDPOINT + `/gymstats/${exercise.id}`, {
          headers: {
            'X-SERJ-TOKEN': this.getCookie('sessionkolacic'),
          },
        })
        .then((response) => {
          if (response === null || response.data === null) {
            console.error('delete exercise - received null response / data')
            return
          }
          vm.getExercises()
          vm.snackbarText = `Exercise [${exercise.id}] ${exercise.exerciseId} deleted`
          vm.showSnackbar = true
        })
        .catch((error) => {
          console.log(error)
          vm.snackbarText = `Error deleting exercise [${exercise.id}] ${exercise.exerciseId}: ${error.message}`
          vm.showSnackbar = true
        })
    },

    onItemsPerPageChange() {
      this.itemsPerPage = parseInt(this.itemsPerPageInput)
      this.onPageChange(this.page)
      localStorage.setItem('itemsPerPageInput', this.itemsPerPageInput)
    },

    onPageChange(page) {
      const vm = this
      axios
        .get(
          process.env.VUE_APP_API_ENDPOINT +
            `/gymstats/list/page/${page}/size/${vm.itemsPerPage}`,
          {
            headers: {
              'X-SERJ-TOKEN': this.getCookie('sessionkolacic'),
            },
          }
        )
        .then((response) => {
          if (response === null || response.data === null) {
            console.error('get all urls - received null response / data')
            return
          }
          vm.handleStatsResp(response)
        })
        .catch((error) => {
          console.log(error)
          vm.mergePending()
        })
    },

    handleStatsResp(response) {
      this.stats = response.data.exercises
      for (let i = 0; i < this.stats.length; i++) {
        this.stats[i].metadataJson = JSON.stringify(this.stats[i].metadata)
        this.stats[i].isTesting =
          this.stats[i].metadata.testing === 'true' ? 'yes' : 'no'
      }
      this.paginationLen = Math.ceil(response.data.total / this.itemsPerPage)
      this.mergePending()
    },

    getColorFromName(name) {
      let hash = 0
      for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash)
      }
      let color = (hash & 0x00ffffff).toString(16).toUpperCase()
      color = '#' + '00000'.substring(0, 6 - color.length) + color
      let r = Math.max(parseInt(color.substring(1, 3), 16), 30)
      let g = Math.max(parseInt(color.substring(3, 5), 16), 30)
      let b = Math.max(parseInt(color.substring(5, 7), 16), 30)
      r = Math.floor((255 - r) * 0.1) + r
      g = Math.floor((255 - g) * 0.1) + g
      b = Math.floor((255 - b) * 0.1) + b
      return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)
    },

    getTextColor(color) {
      let r = parseInt(color.substring(1, 3), 16)
      let g = parseInt(color.substring(3, 5), 16)
      let b = parseInt(color.substring(5, 7), 16)
      let luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
      return luminance > 0.5 ? '#000000' : '#FFFFFF'
    },

    getKilosColor(kilos) {
      // returns different shares of green color based on kilos
      if (kilos < 10) {
        return 'green lighten-5'
      } else if (kilos < 20) {
        return 'green lighten-4'
      } else if (kilos < 30) {
        return 'green lighten-3'
      } else if (kilos < 40) {
        return 'green lighten-2'
      } else if (kilos < 50) {
        return 'green lighten-1'
      } else if (kilos < 60) {
        return 'green'
      } else if (kilos < 70) {
        return 'green darken-1'
      } else if (kilos < 80) {
        return 'green darken-2'
      } else if (kilos < 90) {
        return 'green darken-3'
      } else if (kilos < 100) {
        return 'green darken-4'
      } else {
        return 'green'
      }
    },

    getMuscleGroupColor(muscleGroup) {
      switch (muscleGroup) {
        case 'biceps':
          return 'red'
        case 'triceps':
          return 'blue'
        case 'legs':
          return 'green'
        case 'shoulders':
          return 'orange'
        case 'chest':
          return 'purple'
        case 'back':
          return 'brown'
        case 'other':
          return 'grey'
        default:
          return 'black'
      }
    },
  },
}
</script>
