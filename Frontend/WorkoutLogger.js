document.addEventListener('DOMContentLoaded', () => {
  const API = '/api/workout-logs';

  const form = document.getElementById('workoutLogForm');
  const formHeading = document.getElementById('formHeading');
  const exerciseInput = document.getElementById('exerciseInput');
  const weightInput = document.getElementById('weightInput');
  const setsInput = document.getElementById('setsInput');
  const repsInput = document.getElementById('repsInput');
  const dateInput = document.getElementById('dateInput');
  const notesInput = document.getElementById('notesInput');
  const saveButton = document.getElementById('saveWorkoutBtn');
  const cancelEditButton = document.getElementById('cancelEditBtn');
  const formStatus = document.getElementById('formStatus');
  const volumePreview = document.getElementById('volumePreview');
  const welcomeMessage = document.getElementById('welcomeMessage');
  const authNotice = document.getElementById('authNotice');

  const filterExerciseInput = document.getElementById('filterExerciseInput');
  const filterDateInput = document.getElementById('filterDateInput');
  const clearFiltersBtn = document.getElementById('clearFiltersBtn');

  const logBody = document.getElementById('workoutLogBody');
  const logTableWrap = document.getElementById('logTableWrap');
  const emptyLogMessage = document.getElementById('emptyLogMessage');

  let allLogs = [];
  let editingId = null;
  let authenticated = false;
  let volumeChart = null;

  function today() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function showStatus(text, type = '') {
    formStatus.textContent = text;
    formStatus.className = type ? `status-message ${type}` : 'status-message';
  }

  function updateVolumePreview() {
    const weight = weightInput.valueAsNumber;
    const sets = setsInput.valueAsNumber;
    const reps = repsInput.valueAsNumber;

    if (
      Number.isFinite(weight) && weight >= 0 &&
      Number.isInteger(sets) && sets >= 1 &&
      Number.isInteger(reps) && reps >= 1
    ) {
      const volume = Number((weight * sets * reps).toFixed(2));
      volumePreview.textContent = `${volume} kg`;
    } else {
      volumePreview.textContent = '0 kg';
    }
  }

  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      }
    });

    const data = await response.json();

    if (!response.ok) {
      const error = new Error(data.message || 'Something went wrong.');
      error.status = response.status;
      throw error;
    }

    return data;
  }

  function setLoggedOutState() {
    authenticated = false;
    allLogs = [];
    saveButton.disabled = true;
    authNotice.hidden = false;
    welcomeMessage.textContent = '';
    updateStatistics({
      totalWorkouts: 0,
      totalSets: 0,
      totalReps: 0,
      totalVolume: 0,
      uniqueExercises: 0,
      heaviestWeight: null
    });
    renderLogs();
    renderVolumeChart([]);
  }

  function updateStatistics(stats) {
    document.getElementById('totalWorkouts').textContent = stats.totalWorkouts ?? 0;
    document.getElementById('totalSets').textContent = stats.totalSets ?? 0;
    document.getElementById('totalReps').textContent = stats.totalReps ?? 0;
    document.getElementById('totalVolume').textContent = `${Number(stats.totalVolume ?? 0).toFixed(2)} kg`;
    document.getElementById('uniqueExercises').textContent = stats.uniqueExercises ?? 0;

    const heaviestEl = document.getElementById('heaviestWeight');
    heaviestEl.textContent =
      stats.heaviestWeight === null || stats.heaviestWeight === undefined
        ? '—'
        : `${Number(stats.heaviestWeight).toFixed(2)} kg`;
  }

  function getFilteredLogs() {
    const query = filterExerciseInput.value.trim().toLowerCase();
    const dateFilter = filterDateInput.value;

    return allLogs.filter(entry => {
      const matchesExercise = !query || entry.exercise.toLowerCase().includes(query);
      const matchesDate = !dateFilter || entry.date === dateFilter;
      return matchesExercise && matchesDate;
    });
  }

  function renderLogs() {
    const visibleLogs = getFilteredLogs();
    logBody.replaceChildren();

    if (visibleLogs.length === 0) {
      logTableWrap.hidden = true;
      emptyLogMessage.hidden = false;
      emptyLogMessage.textContent = allLogs.length === 0
        ? 'No workouts logged yet. Add your first session above!'
        : 'No workouts match the current filter.';
      return;
    }

    emptyLogMessage.hidden = true;
    logTableWrap.hidden = false;

    visibleLogs.forEach(entry => {
      const row = document.createElement('tr');

      const dateCell = document.createElement('td');
      dateCell.textContent = entry.date;

      const exerciseCell = document.createElement('td');
      const nameSpan = document.createElement('span');
      nameSpan.className = 'exercise-name';
      nameSpan.textContent = entry.exercise;
      exerciseCell.appendChild(nameSpan);

      if (entry.notes) {
        const notesSpan = document.createElement('span');
        notesSpan.className = 'exercise-notes';
        notesSpan.textContent = entry.notes;
        exerciseCell.appendChild(notesSpan);
      }

      const weightCell = document.createElement('td');
      if (Number(entry.weight) === 0) {
        const bwBadge = document.createElement('span');
        bwBadge.className = 'badge-bodyweight';
        bwBadge.textContent = 'Bodyweight';
        weightCell.appendChild(bwBadge);
      } else {
        weightCell.textContent = `${Number(entry.weight).toFixed(2)} kg`;
      }

      const setsCell = document.createElement('td');
      setsCell.textContent = String(entry.sets);

      const repsCell = document.createElement('td');
      repsCell.textContent = String(entry.reps);

      const volumeCell = document.createElement('td');
      volumeCell.textContent = `${Number(entry.volume).toFixed(2)} kg`;

      const actionsCell = document.createElement('td');
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'row-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'table-btn';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => startEdit(entry));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'table-btn delete-btn';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => deleteEntry(entry.id));

      actionsWrap.append(editBtn, deleteBtn);
      actionsCell.appendChild(actionsWrap);

      row.append(
        dateCell,
        exerciseCell,
        weightCell,
        setsCell,
        repsCell,
        volumeCell,
        actionsCell
      );

      logBody.appendChild(row);
    });
  }

  function renderVolumeChart(entries) {
    if (typeof Chart === 'undefined') {
      return;
    }

    const canvas = document.getElementById('volumeChart');
    if (volumeChart) {
      volumeChart.destroy();
    }

    const dailyTotals = new Map();
    [...entries]
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach(entry => {
        const prev = dailyTotals.get(entry.date) || 0;
        dailyTotals.set(entry.date, Number((prev + entry.volume).toFixed(2)));
      });

    const labels = Array.from(dailyTotals.keys());
    const values = Array.from(dailyTotals.values());

    volumeChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Daily Volume (kg)',
          data: values,
          backgroundColor: 'rgba(255, 60, 0, 0.72)',
          borderColor: '#ff781f',
          borderWidth: 1.5,
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: '#f5f5f5' }
          }
        },
        scales: {
          x: {
            ticks: { color: '#d4d4d4' },
            grid: { color: 'rgba(255, 255, 255, 0.06)' }
          },
          y: {
            beginAtZero: true,
            ticks: { color: '#d4d4d4' },
            grid: { color: 'rgba(255, 255, 255, 0.06)' }
          }
        }
      }
    });
  }

  function resetForm() {
    editingId = null;
    form.reset();
    dateInput.value = today();
    formHeading.textContent = 'Log a Workout';
    saveButton.textContent = 'Log Workout';
    cancelEditButton.hidden = true;
    updateVolumePreview();
  }

  function startEdit(entry) {
    editingId = entry.id;
    exerciseInput.value = entry.exercise;
    weightInput.value = entry.weight;
    setsInput.value = entry.sets;
    repsInput.value = entry.reps;
    dateInput.value = entry.date;
    notesInput.value = entry.notes || '';

    formHeading.textContent = 'Edit Workout Entry';
    saveButton.textContent = 'Update Workout';
    cancelEditButton.hidden = false;
    updateVolumePreview();

    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    exerciseInput.focus();
  }

  async function loadWorkouts() {
    const data = await apiRequest(API);
    allLogs = data.logs || [];
    updateStatistics(data.statistics || {});
    renderLogs();
    renderVolumeChart(allLogs);
  }

  async function deleteEntry(id) {
    if (!window.confirm('Delete this workout entry?')) {
      return;
    }

    try {
      const data = await apiRequest(`${API}/${id}`, {
        method: 'DELETE'
      });

      if (editingId === id) {
        resetForm();
      }

      showStatus(data.message, 'success');
      await loadWorkouts();
    } catch (error) {
      if (error.status === 401) {
        setLoggedOutState();
        showStatus('Session expired. Please log in again.', 'error');
      } else {
        showStatus(error.message, 'error');
      }
    }
  }

  async function initializePage() {
    dateInput.value = today();
    saveButton.disabled = true;

    try {
      const user = await apiRequest('/api/me');
      authenticated = true;
      authNotice.hidden = true;
      saveButton.disabled = false;
      welcomeMessage.textContent = `Ready to train, ${user.name}.`;
      await loadWorkouts();
    } catch (error) {
      if (error.status === 401) {
        setLoggedOutState();
      } else {
        showStatus('Unable to connect to the server.', 'error');
      }
    }
  }

  document.querySelectorAll('.chip-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      exerciseInput.value = btn.dataset.exercise || '';
      weightInput.focus();
    });
  });

  [weightInput, setsInput, repsInput].forEach(input => {
    input.addEventListener('input', updateVolumePreview);
  });

  filterExerciseInput.addEventListener('input', renderLogs);
  filterDateInput.addEventListener('change', renderLogs);
  clearFiltersBtn.addEventListener('click', () => {
    filterExerciseInput.value = '';
    filterDateInput.value = '';
    renderLogs();
  });

  cancelEditButton.addEventListener('click', () => {
    resetForm();
    showStatus('');
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!authenticated || saveButton.disabled) {
      return;
    }

    const exercise = exerciseInput.value.trim();
    const weight = weightInput.valueAsNumber;
    const sets = setsInput.valueAsNumber;
    const reps = repsInput.valueAsNumber;
    const date = dateInput.value;
    const notes = notesInput.value.trim();

    if (!exercise || exercise.length > 100) {
      showStatus('Please enter an exercise name (1–100 characters).', 'error');
      exerciseInput.focus();
      return;
    }

    if (!Number.isFinite(weight) || weight < 0 || weight > 1000) {
      showStatus('Weight must be between 0 and 1000 kg.', 'error');
      weightInput.focus();
      return;
    }

    if (!Number.isInteger(sets) || sets < 1 || sets > 100) {
      showStatus('Sets must be a whole number between 1 and 100.', 'error');
      setsInput.focus();
      return;
    }

    if (!Number.isInteger(reps) || reps < 1 || reps > 1000) {
      showStatus('Reps must be a whole number between 1 and 1000.', 'error');
      repsInput.focus();
      return;
    }

    if (!date) {
      showStatus('Please select a workout date.', 'error');
      dateInput.focus();
      return;
    }

    const isEditing = editingId !== null;
    saveButton.disabled = true;
    saveButton.textContent = isEditing ? 'Updating...' : 'Logging...';
    showStatus('');

    try {
      const data = await apiRequest(
        isEditing ? `${API}/${editingId}` : API,
        {
          method: isEditing ? 'PUT' : 'POST',
          body: JSON.stringify({ exercise, weight, sets, reps, date, notes })
        }
      );

      resetForm();
      showStatus(data.message, 'success');
      await loadWorkouts();
    } catch (error) {
      if (error.status === 401) {
        setLoggedOutState();
        showStatus('Please log in first.', 'error');
      } else {
        showStatus(error.message, 'error');
      }
    } finally {
      saveButton.disabled = !authenticated;
      saveButton.textContent = editingId !== null ? 'Update Workout' : 'Log Workout';
    }
  });

  initializePage();
});
