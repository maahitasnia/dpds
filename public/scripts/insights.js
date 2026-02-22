// Insights Dashboard with Charts - PROFESSIONAL VERSION
console.log('[CHART] Insights Dashboard loaded!');

document.addEventListener('DOMContentLoaded', function() {
    // CHANGE THIS TO '' IF DEPLOYING TO THE SAME SERVER AS BACKEND
    // OR TO YOUR PRODUCTION URL (e.g., 'https://api.yourdomain.com')
    const BASE_URL = 'http://localhost:4000';

    // Initialize authentication first
    if (typeof window.initAuth === 'function') {
        window.initAuth({
            nameElementId: 'employeeName',
            logoutButtonId: 'logoutBtn'
        });
    }
    
    // Elements
    const loadingElement = document.getElementById('loading');
    const insightsContent = document.getElementById('insightsContent');
    const periodButtons = document.querySelectorAll('.period-btn');
    const totalTasks = document.getElementById('totalTasks');
    const completedTasks = document.getElementById('completedTasks');
    const totalHours = document.getElementById('totalHours');

    // Chart instances
    let taskChart, productivityChart, hoursChart, typeChart;

    // State
    let currentPeriod = 7;
    let insightsData = {};

    // ========== PROFESSIONAL CHART CONFIGURATION ==========
    // Professional colors
    const professionalColors = {
        blue: '#2563eb',
        green: '#10b981',
        red: '#ef4444',
        yellow: '#f59e0b',
        purple: '#8b5cf6',
        lightBlue: '#3b82f6',
        cyan: '#06b6d4',
        gray: '#94a3b8'
    };

    // Professional chart options
    const professionalOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                labels: {
                    color: '#64748b',
                    font: {
                        family: "'Inter', sans-serif",
                        size: 12
                    },
                    padding: 15,
                    usePointStyle: true
                }
            },
            tooltip: {
                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                titleColor: '#f8fafc',
                bodyColor: '#e2e8f0',
                borderColor: '#334155',
                borderWidth: 1,
                cornerRadius: 6,
                padding: 10,
                displayColors: true,
                boxPadding: 5
            }
        },
        scales: {
            x: {
                grid: {
                    color: 'rgba(226, 232, 240, 0.5)',
                    drawBorder: false
                },
                ticks: {
                    color: '#64748b',
                    font: {
                        family: "'Inter', sans-serif",
                        size: 11
                    },
                    maxRotation: 45
                }
            },
            y: {
                beginAtZero: true,
                grid: {
                    color: 'rgba(226, 232, 240, 0.5)',
                    drawBorder: false
                },
                ticks: {
                    color: '#64748b',
                    font: {
                        family: "'Inter', sans-serif",
                        size: 11
                    }
                }
            }
        },
        interaction: {
            intersect: false,
            mode: 'index'
        }
    };
    // ========== END PROFESSIONAL CHART CONFIG ==========

    // Initialize
    initializeCharts();
    setupEventListeners();
    
    // Load data asynchronously
    loadInsightsData().then(() => {
        // Hide loading, show content
        loadingElement.style.display = 'none';
        insightsContent.style.display = 'block';
        updateDisplay();
    }).catch((error) => {
        console.error('Failed to load insights:', error);
        // Still show content with fallback data
        loadingElement.style.display = 'none';
        insightsContent.style.display = 'block';
        updateDisplay();
    });

    // Event Listeners
    function setupEventListeners() {
        periodButtons.forEach(btn => {
            btn.addEventListener('click', function() {
                // Update active button
                periodButtons.forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                
                // Update period and refresh data
                currentPeriod = parseInt(this.dataset.period);
                updateDisplay();
            });
        });
    }

    // Load insights data from API with timeout
    async function loadInsightsData() {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                window.location.href = '/login.html';
                return;
            }

            // Load data for all periods with timeout
            for (const period of [7, 30, 90]) {
                try {
                    // Create timeout promise (10 seconds)
                    const timeoutPromise = new Promise((_, reject) => 
                        setTimeout(() => reject(new Error('Request timeout')), 10000)
                    );
                    
                    // Create fetch promise using BASE_URL
                    const fetchPromise = fetch(`${BASE_URL}/api/insights/metrics?period=${period}`, {
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json'
                        }
                    });
                    
                    // Race between fetch and timeout
                    const response = await Promise.race([fetchPromise, timeoutPromise]);

                    if (response.ok) {
                        const data = await response.json();
                        insightsData[period] = data;
                        console.log(`✅ Loaded ${period}-day insights in time`);
                    } else {
                        throw new Error(`HTTP ${response.status}`);
                    }
                } catch (error) {
                    console.warn(`⚠️ Failed to load ${period}-day insights (${error.message}), using fallback data`);
                    // Fallback to sample data
                    insightsData[period] = generatePeriodData(period);
                }
            }

            console.log('✅ Insights data ready:', insightsData);
        } catch (error) {
            console.error('Error loading insights data:', error);
            // Fallback to sample data
            insightsData = generateSampleData();
        }
    }

    // Generate sample data for different periods
    function generateSampleData() {
        const data = {
            7: generatePeriodData(7),
            30: generatePeriodData(30),
            90: generatePeriodData(90)
        };
        return data;
    }

    // Generate data for a specific period
    function generatePeriodData(days) {
        const tasks = Math.floor(Math.random() * 50) + 20;
        const completed = Math.floor(tasks * (0.6 + Math.random() * 0.3));
        const hours = Math.floor(Math.random() * 40) + 20;
        const productivity = Math.floor(Math.random() * 30) + 70;
        
        // Generate daily data for charts
        const dailyData = [];
        const today = new Date();
        
        for (let i = days - 1; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            
            dailyData.push({
                date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                tasksCompleted: Math.floor(Math.random() * 8) + 2,
                tasksAssigned: Math.floor(Math.random() * 10) + 3,
                productivity: Math.floor(Math.random() * 20) + 70,
                hoursWorked: (Math.random() * 4 + 6).toFixed(1),
                teamAverage: Math.floor(Math.random() * 15) + 65
            });
        }

        // Generate task type distribution
        const taskTypes = {
            high: Math.floor(Math.random() * 15) + 5,
            medium: Math.floor(Math.random() * 20) + 10,
            low: Math.floor(Math.random() * 10) + 5
        };

        return {
            tasks,
            completed,
            hours,
            productivity,
            dailyData,
            taskTypes,
            previousPeriod: {
                tasks: Math.floor(tasks * (0.8 + Math.random() * 0.4)),
                completed: Math.floor(completed * (0.8 + Math.random() * 0.4)),
                hours: Math.floor(hours * (0.8 + Math.random() * 0.4)),
                productivity: Math.floor(productivity * (0.8 + Math.random() * 0.4))
            }
        };
    }

    // Initialize charts with PROFESSIONAL styling
    function initializeCharts() {
        // Task Completion Chart - Line chart with professional styling
        const taskCtx = document.getElementById('taskChart').getContext('2d');
        taskChart = new Chart(taskCtx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: 'Tasks Due',
                        data: [],
                        backgroundColor: 'rgba(37, 99, 235, 0.1)',
                        borderColor: professionalColors.blue,
                        borderWidth: 2,
                        tension: 0.4,
                        fill: true,
                        pointBackgroundColor: professionalColors.blue,
                        pointBorderColor: '#ffffff',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 6
                    },
                    {
                        label: 'Completed Tasks',
                        data: [],
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        borderColor: professionalColors.green,
                        borderWidth: 2,
                        tension: 0.4,
                        fill: true,
                        pointBackgroundColor: professionalColors.green,
                        pointBorderColor: '#ffffff',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 6
                    }
                ]
            },
            options: {
                ...professionalOptions,
                plugins: {
                    ...professionalOptions.plugins,
                    legend: {
                        position: 'top',
                        labels: {
                            ...professionalOptions.plugins.legend.labels,
                            padding: 20
                        }
                    }
                }
            }
        });

        // Productivity Chart - Line chart with professional styling
        const productivityCtx = document.getElementById('productivityChart').getContext('2d');
        productivityChart = new Chart(productivityCtx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: 'Your Productivity Score',
                        data: [],
                        borderColor: professionalColors.purple,
                        backgroundColor: 'rgba(139, 92, 246, 0.1)',
                        borderWidth: 2,
                        tension: 0.4,
                        fill: true,
                        pointBackgroundColor: professionalColors.purple,
                        pointBorderColor: '#ffffff',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 6
                    }
                ]
            },
            options: {
                ...professionalOptions,
                plugins: {
                    ...professionalOptions.plugins,
                    legend: {
                        position: 'top',
                        labels: {
                            ...professionalOptions.plugins.legend.labels
                        }
                    }
                },
                scales: {
                    ...professionalOptions.scales,
                    y: {
                        ...professionalOptions.scales.y,
                        suggestedMin: 50,
                        suggestedMax: 100
                    }
                }
            }
        });

        // Hours Worked Chart - Bar chart with professional styling
        const hoursCtx = document.getElementById('hoursChart').getContext('2d');
        hoursChart = new Chart(hoursCtx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [
                    {
                        label: 'Hours Worked',
                        data: [],
                        backgroundColor: professionalColors.lightBlue,
                        borderColor: professionalColors.blue,
                        borderWidth: 1,
                        borderRadius: 6,
                        borderSkipped: false
                    }
                ]
            },
            options: {
                ...professionalOptions,
                plugins: {
                    ...professionalOptions.plugins,
                    legend: {
                        position: 'top',
                        labels: {
                            ...professionalOptions.plugins.legend.labels
                        }
                    }
                },
                scales: {
                    ...professionalOptions.scales,
                    y: {
                        ...professionalOptions.scales.y,
                        title: {
                            display: true,
                            text: 'Hours',
                            color: '#64748b',
                            font: {
                                family: "'Inter', sans-serif",
                                size: 12
                            }
                        }
                    }
                }
            }
        });

        // Task Distribution Chart - Doughnut chart with professional styling
        const typeCtx = document.getElementById('typeChart').getContext('2d');
        typeChart = new Chart(typeCtx, {
            type: 'doughnut',
            data: {
                labels: ['Completed', 'Missed', 'Pending', 'Tasks Due'],
                datasets: [
                    {
                        data: [],
                        backgroundColor: [
                            professionalColors.green,     // Completed
                            professionalColors.red,       // Missed
                            professionalColors.yellow,    // Pending
                            professionalColors.blue       // Tasks Due
                        ],
                        borderColor: '#ffffff',
                        borderWidth: 2,
                        borderRadius: 4,
                        spacing: 4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            color: '#64748b',
                            font: {
                                family: "'Inter', sans-serif",
                                size: 12
                            },
                            padding: 15,
                            usePointStyle: true,
                            pointStyle: 'circle'
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(15, 23, 42, 0.95)',
                        titleColor: '#f8fafc',
                        bodyColor: '#e2e8f0',
                        borderColor: '#334155',
                        borderWidth: 1,
                        cornerRadius: 6,
                        padding: 10,
                        displayColors: true,
                        boxPadding: 5,
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
                                return `${label}: ${value} (${percentage}%)`;
                            }
                        }
                    }
                },
                cutout: '65%'
            }
        });
    }

    // Update all displays
    function updateDisplay() {
        const data = insightsData[currentPeriod];
        
        updateMetrics(data);
        updateCharts(data);
    }

    // Update metrics cards with safety checks
    function updateMetrics(data) {
        // Total Tasks
        totalTasks.textContent = data.tasks || 0;
        
        // Completed Tasks
        completedTasks.textContent = data.completed || 0;
        
        // Total Hours
        totalHours.textContent = data.hours || 0;
    }

    // Update charts with new data (with safety checks)
    function updateCharts(data) {
        const labels = data.dailyData?.map(d => d.date) || [];
        
        // Task Completion Chart
        taskChart.data.labels = labels;
        taskChart.data.datasets[0].data = data.dailyData?.map(d => d.tasksAssigned || 0) || [];
        taskChart.data.datasets[1].data = data.dailyData?.map(d => d.tasksCompleted || 0) || [];
        taskChart.update('none'); // 'none' prevents animation on period change
        
        // Productivity Chart
        productivityChart.data.labels = labels;
        productivityChart.data.datasets[0].data = data.dailyData?.map(d => d.productivity || 0) || [];
        productivityChart.update('none');
        
        // Hours Worked Chart
        hoursChart.data.labels = labels;
        hoursChart.data.datasets[0].data = data.dailyData?.map(d => parseFloat(d.hoursWorked) || 0) || [];
        hoursChart.update('none');
        
        // Task Distribution Chart
        const completed = data.completed || 0;
        const total = data.tasks || 0;
        const missed = data.missed || 0;
        const pending = Math.max(0, total - completed - missed);
        const tasksDue = Math.max(0, total - completed);
        
        typeChart.data.datasets[0].data = [completed, missed, pending, tasksDue];
        typeChart.update('none');
    }

    console.log('✅ Insights Dashboard initialized with professional styling!');
});