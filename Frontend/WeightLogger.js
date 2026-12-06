
document.addEventListener('DOMContentLoaded', () => {
    const API = '/api/weights';

    const form = document.getElementById('weightForm');
    const weightInput = document.getElementById('weight');
    const dateInput = document.getElementById('logDate');
    const message = document.getElementById('weightMessage');
    const history = document.getElementById('weightHistory');
    const emptyHistory = document.getElementById('emptyHistory');
    const saveButton = document.getElementById('saveWeightButton');
    const cancelButton = document.getElementById('cancelEdit');

    let editingId = null;
    let weightChart = null;

    // Get today's date in local timezone
    function today() {
        const now = new Date();

        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    dateInput.value = today();

    // Display success or error messages
    function showMessage(text, isError = false) {
        message.textContent = text;
        message.style.color = isError ? '#ff5555' : '#22c55e';
    }

    // Communicate with the backend
    async function request(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });

        if (response.status === 401) {
            throw new Error('Please log in first.');
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Something went wrong.');
        }

        return data;
    }

    // Update dashboard statistics
    function updateStatistics(stats) {
        const fields = [
            'startingWeight',
            'currentWeight',
            'lowestWeight',
            'highestWeight',
            'averageWeight',
            'totalChange',
            'percentageChange',
            'totalEntries'
        ];

        fields.forEach(field => {
            const element = document.getElementById(field);
            const value = stats[field];

            if (value === null || value === undefined) {
                element.textContent = '—';
                return;
            }

            if (field === 'totalEntries') {
                element.textContent = value;
            } else if (field === 'percentageChange') {
                element.textContent = `${Number(value).toFixed(2)}%`;
            } else {
                element.textContent = `${Number(value).toFixed(2)} kg`;
            }
        });
    }

    // Display weight history
    function renderHistory(entries) {
        history.replaceChildren();
        emptyHistory.hidden = entries.length > 0;

        if (entries.length === 0) {
            emptyHistory.textContent = 'No weight entries yet.';
        }

        [...entries].reverse().forEach(entry => {
            const row = document.createElement('tr');

            const dateCell = document.createElement('td');
            dateCell.textContent = entry.date;

            const weightCell = document.createElement('td');
            weightCell.textContent = Number(entry.weight).toFixed(2);

            const actionsCell = document.createElement('td');

            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.textContent = 'Edit';
            editButton.className = 'edit-btn';

            editButton.addEventListener('click', () => {
                editingId = entry.id;
                weightInput.value = entry.weight;
                dateInput.value = entry.date;

                saveButton.textContent = 'Update Weight';
                cancelButton.hidden = false;

                form.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                });

                weightInput.focus();
            });

            const deleteButton = document.createElement('button');
            deleteButton.type = 'button';
            deleteButton.textContent = 'Delete';
            deleteButton.className = 'delete-btn';

            deleteButton.addEventListener('click', () => {
                deleteEntry(entry.id);
            });

            actionsCell.append(editButton, deleteButton);
            row.append(dateCell, weightCell, actionsCell);
            history.appendChild(row);
        });
    }

    // Render Chart.js progress graph
    function renderChart(entries) {
        if (typeof Chart === 'undefined') {
            console.warn('Chart.js could not be loaded.');
            return;
        }

        const canvas = document.getElementById('weightChart');

        if (weightChart) {
            weightChart.destroy();
        }

        weightChart = new Chart(canvas, {
            type: 'line',
            data: {
                labels: entries.map(entry => entry.date),
                datasets: [{
                    label: 'Weight (kg)',
                    data: entries.map(entry => entry.weight),
                    borderColor: '#22c55e',
                    backgroundColor: 'rgba(34, 197, 94, 0.15)',
                    pointBackgroundColor: '#22c55e',
                    pointRadius: 5,
                    pointHoverRadius: 7,
                    borderWidth: 3,
                    tension: 0.3,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: {
                            color: '#ffffff'
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#ffffff' },
                        grid: {
                            color: 'rgba(255,255,255,0.08)'
                        }
                    },
                    y: {
                        beginAtZero: false,
                        ticks: { color: '#ffffff' },
                        grid: {
                            color: 'rgba(255,255,255,0.08)'
                        }
                    }
                }
            }
        });
    }

    // Retrieve all entries from PostgreSQL through API
    async function loadWeights() {
        const data = await request(API);

        updateStatistics(data.statistics);
        renderHistory(data.entries);
        renderChart(data.entries);
    }

    // Reset form after saving or cancelling
    function resetForm() {
        editingId = null;
        form.reset();

        dateInput.value = today();
        saveButton.textContent = 'Save Weight';
        cancelButton.hidden = true;
    }

    // Save or update weight without reloading page
    form.addEventListener('submit', async event => {
        event.preventDefault();

        const weight = weightInput.valueAsNumber;
        const date = dateInput.value;

        if (!Number.isFinite(weight) || weight < 25 || weight > 350) {
            showMessage('Weight must be between 25 and 350 kg.', true);
            return;
        }

        if (!date) {
            showMessage('Please select a date.', true);
            return;
        }

        saveButton.disabled = true;

        try {
            const isEditing = editingId !== null;

            const data = await request(
                isEditing ? `${API}/${editingId}` : API,
                {
                    method: isEditing ? 'PUT' : 'POST',
                    body: JSON.stringify({ weight, date })
                }
            );

            resetForm();
            showMessage(data.message);

            try {
                await loadWeights();
            } catch (error) {
                showMessage(
                    'Weight saved, but history could not refresh: ' +
                    error.message,
                    true
                );
            }

        } catch (error) {
            showMessage(error.message, true);
        } finally {
            saveButton.disabled = false;
        }
    });

    // Delete an existing entry
    async function deleteEntry(id) {
        if (!window.confirm('Delete this weight entry?')) {
            return;
        }

        try {
            const data = await request(`${API}/${id}`, {
                method: 'DELETE'
            });

            if (editingId === id) {
                resetForm();
            }

            showMessage(data.message);

            try {
                await loadWeights();
            } catch (error) {
                showMessage(
                    'Entry deleted, but history could not refresh: ' +
                    error.message,
                    true
                );
            }

        } catch (error) {
            showMessage(error.message, true);
        }
    }

    cancelButton.addEventListener('click', () => {
        resetForm();
        showMessage('');
    });

    // Load existing entries when page opens
    loadWeights().catch(error => {
        showMessage(error.message, true);
    });
});
