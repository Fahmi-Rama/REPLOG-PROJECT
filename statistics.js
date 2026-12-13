/**
 * ============================================================================
 * REPLOG — Statistics View & Chart.js Module
 * Menangani ringkasan statistik, rincian gerakan, dan seluruh visualisasi grafik
 * ============================================================================
 */

function setupStatisticsControls() {
  document.querySelectorAll('[data-chart-period]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-chart-period]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      appState.chartConfig.period = btn.getAttribute('data-chart-period');
      renderStatisticsChart();
      r9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8();
    });
  });

  const metricSelect = document.getElementById('stats-metric-select');
  if (metricSelect) {
    metricSelect.addEventListener('change', (e) => {
      appState.chartConfig.metric = e.target.value;
      renderStatisticsChart();
      r9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8();
    });
  }
}

function renderStatisticsView() {
  const stats = computeOverallStats(appState.journals);

  const elEx = document.getElementById('stat-total-exercises');
  const elUnique = document.getElementById('stat-unique-exercises');
  const elSets = document.getElementById('stat-total-sets');
  const elAvgSets = document.getElementById('stat-avg-sets');
  const elReps = document.getElementById('stat-total-reps');
  const elAvgReps = document.getElementById('stat-avg-reps');
  const elDur = document.getElementById('stat-total-duration');
  const elDist = document.getElementById('stat-total-distance');

  const avgSets = stats.days > 0 ? (stats.sets / stats.days).toFixed(1) : 0;
  const avgReps = stats.days > 0 ? Math.round(stats.reps / stats.days) : 0;

  if (elEx) elEx.textContent = stats.exercises;
  if (elUnique) elUnique.textContent = `${stats.uniqueExercises} jenis gerakan berbeda`;
  if (elSets) elSets.textContent = stats.sets;
  if (elAvgSets) elAvgSets.textContent = `Rata-rata ${avgSets} set / hari`;
  if (elReps) elReps.textContent = stats.reps;
  if (elAvgReps) elAvgReps.textContent = `Rata-rata ${avgReps} reps / hari`;
  if (elDur) elDur.textContent = Math.round(stats.duration);
  if (elDist) elDist.textContent = `Total jarak: ${Number(stats.distance.toFixed(1))} km`;

  renderPeriodSummaries();
  renderExerciseBreakdown();
  renderStatisticsChart();
  r9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8();
  refreshLucideIcons();
}

function renderPeriodSummaries() {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Minggu
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);

  const mondayISO = toLocalISODate(monday);
  const sundayISO = toLocalISODate(sunday);

  const weeklyJournals = appState.journals.filter(
    (j) => j.date >= mondayISO && j.date <= sundayISO
  );
  const weeklyStats = computeOverallStats(weeklyJournals);

  const wRange = document.getElementById('weekly-range-label');
  const wBadge = document.getElementById('weekly-trend-badge');
  const wDays = document.getElementById('weekly-days');
  const wSets = document.getElementById('weekly-sets');
  const wReps = document.getElementById('weekly-reps');
  const wDur = document.getElementById('weekly-duration');

  if (wRange) wRange.textContent = `${formatShortDate(mondayISO)} – ${formatShortDate(sundayISO)}`;
  if (wBadge) wBadge.textContent = `${weeklyStats.days} Hari Aktif`;
  if (wDays) wDays.textContent = weeklyStats.days;
  if (wSets) wSets.textContent = weeklyStats.sets;
  if (wReps) wReps.textContent = weeklyStats.reps;
  if (wDur) wDur.textContent = `${Math.round(weeklyStats.duration)}m`;

  // Bulan berjalan
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthlyJournals = appState.journals.filter((j) => j.date.startsWith(currentMonthPrefix));
  const monthlyStats = computeOverallStats(monthlyJournals);

  const monthName = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(now);

  const mRange = document.getElementById('monthly-range-label');
  const mBadge = document.getElementById('monthly-trend-badge');
  const mDays = document.getElementById('monthly-days');
  const mSets = document.getElementById('monthly-sets');
  const mReps = document.getElementById('monthly-reps');
  const mDur = document.getElementById('monthly-duration');

  if (mRange) mRange.textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  if (mBadge) mBadge.textContent = `${monthlyStats.days} Hari Aktif`;
  if (mDays) mDays.textContent = monthlyStats.days;
  if (mSets) mSets.textContent = monthlyStats.sets;
  if (mReps) mReps.textContent = monthlyStats.reps;
  if (mDur) mDur.textContent = `${Math.round(monthlyStats.duration)}m`;
}

function renderExerciseBreakdown() {
  const container = document.getElementById('exercise-breakdown-list');
  if (!container) return;

  if (appState.journals.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon"><i data-lucide="activity"></i></div>
        <h3 class="empty-state__title">Belum Ada Data Gerakan</h3>
        <p class="empty-state__text">
          Statistik per jenis olahraga akan otomatis muncul setelah kamu mencatat jurnal pertama.
        </p>
      </div>
    `;
    return;
  }

  const map = new Map();
  appState.journals.forEach((journal) => {
    (journal.exercises || []).forEach((ex) => {
      const key = ex.name.trim().toLowerCase();
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, {
          name: ex.name.trim(),
          sessions: 0,
          sets: 0,
          reps: 0,
          duration: 0,
          distance: 0,
        });
      }
      const item = map.get(key);
      const totals = getExerciseTotals(ex);
      item.sessions += 1;
      item.sets += totals.sets;
      item.reps += totals.reps;
      item.duration += totals.duration;
      item.distance += totals.distance;
    });
  });

  const sortedItems = Array.from(map.values()).sort((a, b) => b.sessions - a.sessions);
  const maxSessions = sortedItems[0] ? sortedItems[0].sessions : 1;

  container.innerHTML = `
    <div class="breakdown-list">
      ${sortedItems
        .map((item) => {
          const pct = Math.round((item.sessions / maxSessions) * 100);
          return `
            <div class="breakdown-item">
              <div class="breakdown-item__header">
                <span class="breakdown-item__name">${escapeHtml(item.name)}</span>
                <span class="breakdown-item__count">${item.sessions}× dicatat</span>
              </div>
              <div class="breakdown-bar-track">
                <div class="breakdown-bar-fill" style="width: ${pct}%"></div>
              </div>
              <div class="breakdown-item__stats">
                <span><strong>${item.sets}</strong> Set</span>
                <span><strong>${item.reps}</strong> Reps</span>
                ${item.duration > 0 ? `<span><strong>${item.duration}</strong> Menit</span>` : ''}
                ${item.distance > 0 ? `<span><strong>${item.distance}</strong> km</span>` : ''}
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function buildChartDataset(period, metric) {
  const labels = [];
  const values = [];

  const getMetricValue = (journal) => {
    const t = getJournalTotals(journal);
    if (metric === 'sets') return t.sets;
    if (metric === 'duration') return t.duration;
    return t.reps;
  };

  if (period === 'weekly') {
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const iso = toLocalISODate(d);
      labels.push(formatShortDate(iso));
      const sum = appState.journals
        .filter((j) => j.date === iso)
        .reduce((acc, j) => acc + getMetricValue(j), 0);
      values.push(sum);
    }
  } else if (period === 'monthly') {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      labels.push(`${day}`);
      const sum = appState.journals
        .filter((j) => j.date === iso)
        .reduce((acc, j) => acc + getMetricValue(j), 0);
      values.push(sum);
    }
  } else {
    // By Day (Hari 1, Hari 2, dst)
    const sorted = [...appState.journals]
      .sort((a, b) => a.dayNumber - b.dayNumber)
      .slice(-14);

    sorted.forEach((j) => {
      labels.push(`Hari ${j.dayNumber}`);
      values.push(getMetricValue(j));
    });
  }

  return { labels, values };
}

function renderDashboardMiniChart() {
  const area = document.getElementById('dashboard-chart-area');
  if (!area) return;

  if (appState.journals.length === 0) {
    if (appState.charts.dashboard) {
      appState.charts.dashboard.destroy();
      appState.charts.dashboard = null;
    }
    area.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon"><i data-lucide="bar-chart-2"></i></div>
        <h3 class="empty-state__title">Grafik Menunggu Data</h3>
        <p class="empty-state__text">
          Grafik aktivitas harian akan ditampilkan di sini setelah ada jurnal tersimpan.
        </p>
      </div>
    `;
    return;
  }

  area.innerHTML = `
    <div class="chart-canvas-wrapper chart-canvas-wrapper--mini">
      <canvas id="dashboard-weekly-canvas"></canvas>
    </div>
  `;

  const canvas = document.getElementById('dashboard-weekly-canvas');
  if (!canvas || typeof window.Chart === 'undefined') return;

  if (appState.charts.dashboard) {
    appState.charts.dashboard.destroy();
  }

  const { labels, values } = buildChartDataset('weekly', 'reps');

  appState.charts.dashboard = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Total Repetisi',
          data: values,
          backgroundColor: 'rgba(183, 243, 107, 0.78)',
          hoverBackgroundColor: '#B7F36B',
          borderRadius: 8,
          maxBarThickness: 32,
        },
      ],
    },
    options: getCommonChartOptions('Reps'),
  });
}

function renderStatisticsChart() {
  const container = document.getElementById('stats-main-chart-container');
  const subtitleEl = document.getElementById('stats-chart-subtitle');
  if (!container) return;

  const { period, metric } = appState.chartConfig;

  const metricNames = {
    reps: 'Repetisi',
    sets: 'Set',
    duration: 'Durasi (Menit)',
  };

  const periodNames = {
    weekly: 'dalam 7 hari terakhir',
    monthly: 'sepanjang bulan berjalan',
    'by-day': 'berdasarkan urutan Hari 1 ke atas',
  };

  if (subtitleEl) {
    subtitleEl.textContent = `Volume ${metricNames[metric]} ${periodNames[period]}`;
  }

  if (appState.journals.length === 0) {
    if (appState.charts.statistics) {
      appState.charts.statistics.destroy();
      appState.charts.statistics = null;
    }
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon"><i data-lucide="line-chart"></i></div>
        <h3 class="empty-state__title">Belum Ada Grafik Progres</h3>
        <p class="empty-state__text">
          Catat minimal satu jurnal latihan untuk melihat visualisasi grafik progresmu.
        </p>
      </div>
    `;
    refreshLucideIcons();
    return;
  }

  container.innerHTML = `
    <div class="chart-canvas-wrapper">
      <canvas id="statistics-main-canvas"></canvas>
    </div>
  `;

  const canvas = document.getElementById('statistics-main-canvas');
  if (!canvas || typeof window.Chart === 'undefined') return;

  if (appState.charts.statistics) {
    appState.charts.statistics.destroy();
  }

  const { labels, values } = buildChartDataset(period, metric);
  const chartType = period === 'by-day' ? 'line' : 'bar';

  appState.charts.statistics = new window.Chart(canvas, {
    type: chartType,
    data: {
      labels,
      datasets: [
        {
          label: metricNames[metric],
          data: values,
          backgroundColor:
            chartType === 'line' ? 'rgba(183, 243, 107, 0.16)' : 'rgba(183, 243, 107, 0.8)',
          borderColor: '#B7F36B',
          borderWidth: chartType === 'line' ? 2.5 : 0,
          pointBackgroundColor: '#B7F36B',
          pointRadius: chartType === 'line' ? 4 : 0,
          fill: chartType === 'line',
          tension: 0.35,
          borderRadius: 8,
          maxBarThickness: 36,
        },
      ],
    },
    options: getCommonChartOptions(metricNames[metric]),
  });
}

function getCommonChartOptions(unitLabel) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: 'rgba(16, 19, 16, 0.94)',
        titleColor: '#F5F7F2',
        bodyColor: '#B7F36B',
        borderColor: 'rgba(183, 243, 107, 0.35)',
        borderWidth: 1,
        padding: 10,
        displayColors: false,
        callbacks: {
          label: (ctx) => `${ctx.parsed.y} ${unitLabel}`,
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          color: '#929A90',
          font: {
            family: "'DM Sans', sans-serif",
            size: 11,
          },
        },
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(255, 255, 255, 0.06)',
        },
        ticks: {
          color: '#929A90',
          precision: 0,
          font: {
            family: "'DM Sans', sans-serif",
            size: 11,
          },
        },
      },
    },
  };
}

/* ==========================================================================
   METRIK BARU: WORKOUT & REST ACTIVITY (1 TANGGAL = 1 STATUS AKTIVITAS)
   ========================================================================== */
function getDailyActivityStatusMap() {
  const statusByDate = new Map();

  // Urutkan berdasarkan dayNumber agar jika ada >1 entri pada tanggal yang sama,
  // status Sesi Latihan ('workout') tetap diprioritaskan dan tidak terhitung ganda.
  const sorted = [...appState.journals].sort((a, b) => a.dayNumber - b.dayNumber);

  sorted.forEach((journal) => {
    const dateKey = journal.date;
    if (!dateKey) return;

    const currentStatus = statusByDate.get(dateKey);
    const incomingStatus = journal.sessionType === 'rest' ? 'rest' : 'workout';

    if (!currentStatus) {
      statusByDate.set(dateKey, {
        status: incomingStatus,
        dayNumber: journal.dayNumber,
        date: dateKey,
        note: journal.note || '',
      });
    } else if (currentStatus.status === 'rest' && incomingStatus === 'workout') {
      statusByDate.set(dateKey, {
        status: 'workout',
        dayNumber: journal.dayNumber,
        date: dateKey,
        note: journal.note || currentStatus.note,
      });
    }
  });

  return statusByDate;
}

function buildWorkoutRestDataset(period) {
  const labels = [];
  const data = [];
  const bgColors = [];
  const hoverColors = [];
  const metaList = [];

  const statusMap = getDailyActivityStatusMap();

  const pushEntry = (label, entry) => {
    labels.push(label);

    if (!entry) {
      // Tidak ada jurnal pada tanggal tersebut -> nilai null agar tidak tampil batang
      data.push(null);
      bgColors.push('transparent');
      hoverColors.push('transparent');
      metaList.push(null);
      return;
    }

    const isWorkout = entry.status === 'workout';
    data.push(1);
    bgColors.push(isWorkout ? 'rgba(183, 243, 107, 0.85)' : 'rgba(96, 165, 250, 0.85)');
    hoverColors.push(isWorkout ? '#B7F36B' : '#60a5fa');
    metaList.push(entry);
  };

  if (period === 'weekly') {
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const iso = toLocalISODate(d);
      pushEntry(formatShortDate(iso), statusMap.get(iso) || null);
    }
  } else if (period === 'monthly') {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      pushEntry(`${day}`, statusMap.get(iso) || null);
    }
  } else {
    // Filter 'by-day' (Per Hari): Urutkan tanggal unik dari jurnal yang tercatat
    const uniqueDates = Array.from(statusMap.keys()).sort((a, b) => a.localeCompare(b));
    uniqueDates.forEach((iso) => {
      const entry = statusMap.get(iso);
      pushEntry(`Hari ${entry.dayNumber}`, entry);
    });
  }

  return { labels, data, bgColors, hoverColors, metaList };
}

function r9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8() {
  const container = document.getElementById('stats-activity-chart-container');
  const subtitleEl = document.getElementById('activity-pattern-subtitle');
  if (!container) return;

  const { period } = appState.chartConfig;

  const periodDescriptions = {
    weekly: 'Pola status aktivitas harian dalam 7 hari terakhir',
    monthly: 'Pola status aktivitas harian sepanjang bulan berjalan',
    'by-day': 'Pola status aktivitas per tanggal unik yang tercatat',
  };

  if (subtitleEl) {
    subtitleEl.textContent = periodDescriptions[period] || periodDescriptions.weekly;
  }

  if (appState.journals.length === 0) {
    if (appState.charts.activityPattern) {
      appState.charts.activityPattern.destroy();
      appState.charts.activityPattern = null;
    }
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon"><i data-lucide="calendar-check"></i></div>
        <h3 class="empty-state__title">Belum Ada Pola Aktivitas</h3>
        <p class="empty-state__text">
          Catat Sesi Latihan atau Rest Day untuk melihat pola aktivitas harianmu di sini.
        </p>
      </div>
    `;
    refreshLucideIcons();
    return;
  }

  container.innerHTML = `
    <div class="chart-canvas-wrapper chart-canvas-wrapper--activity">
      <canvas id="statistics-activity-canvas"></canvas>
    </div>
  `;

  const canvas = document.getElementById('statistics-activity-canvas');
  if (!canvas || typeof window.Chart === 'undefined') return;

  if (appState.charts.activityPattern) {
    appState.charts.activityPattern.destroy();
  }

  const { labels, data, bgColors, hoverColors, metaList } = buildWorkoutRestDataset(period);

  appState.charts.activityPattern = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Status Aktivitas',
          data,
          backgroundColor: bgColors,
          hoverBackgroundColor: hoverColors,
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 34,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 450,
        easing: 'easeOutQuart',
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: 'rgba(16, 19, 16, 0.94)',
          titleColor: '#F5F7F2',
          bodyColor: '#F5F7F2',
          borderColor: 'rgba(255, 255, 255, 0.16)',
          borderWidth: 1,
          padding: 11,
          displayColors: true,
          filter: (tooltipItem) => metaList[tooltipItem.dataIndex] !== null,
          callbacks: {
            title: (items) => {
              if (!items.length) return '';
              const meta = metaList[items[0].dataIndex];
              return meta ? `${formatDisplayDate(meta.date)} (Hari ${meta.dayNumber})` : '';
            },
            label: (ctx) => {
              const meta = metaList[ctx.dataIndex];
              if (!meta) return '';
              return meta.status === 'workout' ? ' Status: Workout' : ' Status: Rest Day';
            },
            labelColor: (ctx) => {
              const meta = metaList[ctx.dataIndex];
              const color = meta && meta.status === 'rest' ? '#60a5fa' : '#B7F36B';
              return {
                borderColor: color,
                backgroundColor: color,
                borderRadius: 3,
              };
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: '#929A90',
            font: {
              family: "'DM Sans', sans-serif",
              size: 11,
            },
          },
        },
        y: {
          min: 0,
          max: 1.25,
          grid: {
            color: 'rgba(255, 255, 255, 0.05)',
          },
          ticks: {
            stepSize: 1,
            color: '#929A90',
            font: {
              family: "'DM Sans', sans-serif",
              size: 11,
            },
            callback: (val) => (val === 1 ? 'Tercatat' : ''),
          },
        },
      },
    },
  });
}