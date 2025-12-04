// --- 1. DATOS DE EJEMPLO Y UTILIDADES DE DATOS ---

// Definición de colores fijos para las carreras específicas
const FIXED_PROGRAM_COLORS = {
    "Combustión": '#f87171',   // Rojo
    "Sistemas": '#34d399',     // Verde
    "Mecatronica": '#a855f7',  // Morado
};

// Paleta de colores por defecto para otras carreras o gráficos genéricos
const DEFAULT_PROGRAM_COLORS = [
  '#60a5fa', // blue-400 (accent)
  '#facc15', // yellow-400
  '#fb923c', // orange-400
  '#e879f9', // pink-400
  '#78716c', // stone-400
  '#2dd4bf', // teal-400
];

function getProgramColor(programName, index = 0) {
    // 1. Priorizar el color fijo si la carrera está definida
    if (FIXED_PROGRAM_COLORS[programName]) {
        return FIXED_PROGRAM_COLORS[programName];
    }
    // 2. Usar la paleta por defecto para otras carreras
    return DEFAULT_PROGRAM_COLORS[index % DEFAULT_PROGRAM_COLORS.length];
}


let dataset = [
  {year:2021, applicants:420, programs:{"Mecatronica":120,"Sistemas":300,"Combustión":80}, passRate:0},
  {year:2022, applicants:510, programs:{"Mecatronica":160,"Sistemas":120,"Combustión":95}, passRate:0},
  {year:2023, applicants:590, programs:{"Mecatronica":210,"Sistemas":230,"Combustión":120}, passRate:0},
  {year:2024, applicants:640, programs:{"Mecatronica":120,"Sistemas":160,"Combustión":140}, passRate:0},
  {year:2025, applicants:640, programs:{"Mecatronica":120,"Sistemas":160,"Combustión":140}, passRate:0}
];

let allProgramNames = []; 

// El resto de las funciones de utilidad (aggregatePrograms, getChangeRate, etc.) permanecen igual...

function extractProgramNames(data = dataset) {
    const names = new Set();
    data.forEach(d => {
        if (d.programs) {
            Object.keys(d.programs).forEach(name => names.add(name));
        }
    });
    allProgramNames = Array.from(names).sort();
}

function aggregatePrograms(data = dataset){
  const map = {};
  data.forEach(d=>{for(const [k,v] of Object.entries(d.programs||{})){map[k] = (map[k]||0)+v}});
  const arr = Object.entries(map).map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count);
  return arr;
}

function getChangeRate(data, key){
  if(data.length < 2) return { value: 0, text: '-', year: '' };
  const latest = data[data.length - 1][key];
  const previous = data[data.length - 2][key];
  const prevYear = data[data.length - 2].year;
  
  if (previous === 0) return { value: 0, text: 'Nuevo', year: prevYear };
  
  const change = latest - previous;
  const rate = (change / previous) * 100;
  
  const sign = rate >= 0 ? '▲' : '▼';
  const className = rate >= 0 ? 'change-positive' : 'change-negative';
  
  return {
    value: rate.toFixed(1),
    text: `<span class="${className}">${sign} ${Math.abs(rate).toFixed(1)}%</span> vs. ${prevYear}`,
    year: prevYear
  };
}


// --- 2. MANEJO DEL DOM Y ESTADÍSTICAS (Sin cambios relevantes) ---
const DOMElements = {
  yearFilter: document.getElementById('yearFilter'),
  programFilter: document.getElementById('programFilter'),
  resetBtn: document.getElementById('resetBtn'),
  csvInput: document.getElementById('csvInput'),
  topStats: document.getElementById('topStats'),
  dataTable: document.getElementById('dataTable'),
  dataTableBody: document.querySelector('#dataTable tbody'),
  statusMessage: document.getElementById('statusMessage'),
};
let currentDataRows = [];

function renderStats(data = dataset){
  const totalApplicants = data.reduce((s,d)=>s+d.applicants,0);
  const latest = data.length > 0 ? data[data.length-1] : { applicants: 0, year: 'N/A' };
  const topPrograms = aggregatePrograms(data);
  const changeRate = getChangeRate(data, 'applicants');

  DOMElements.topStats.innerHTML = `
    <div class="stat"><h3>${totalApplicants}</h3><p>Total de aspirantes (periodo)</p></div>
    <div class="stat"><h3>${latest.applicants} (${changeRate.text})</h3><p>Aspirantes (${latest.year})</p></div>
    <div class="stat"><h3>${topPrograms[0]?.name || '-'} (${topPrograms[0]?.count || 0})</h3><p>Carrera más solicitada</p></div>
  `;
}

function renderTable(rows){
  currentDataRows = rows; 
  DOMElements.dataTableBody.innerHTML = '';
  rows.forEach(d=>{
    const topProg = Object.entries(d.programs||{}).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]+` (${x[1]})`).join(', ');
    const tr = document.createElement('tr'); 
    tr.innerHTML=`<td>${d.year}</td><td>${d.applicants}</td><td>${topProg}</td><td>${d.passRate}%</td>`; 
    DOMElements.dataTableBody.appendChild(tr);
  });
}

function populateYears(){
  DOMElements.yearFilter.innerHTML='';
  const optAll = document.createElement('option'); optAll.value='all'; optAll.textContent='Todos'; DOMElements.yearFilter.appendChild(optAll);
  dataset.map(d=>d.year).sort().forEach(y=>{const o=document.createElement('option');o.value=y;o.textContent=y;DOMElements.yearFilter.appendChild(o)});
}

function populatePrograms(){
    extractProgramNames(dataset);
    DOMElements.programFilter.innerHTML='';
    const optAll = document.createElement('option'); optAll.value='all'; optAll.textContent='Todas'; DOMElements.programFilter.appendChild(optAll);
    allProgramNames.forEach(p=>{const o=document.createElement('option');o.value=p;o.textContent=p;DOMElements.programFilter.appendChild(o)});
}

function showStatus(message, isError = false){
  DOMElements.statusMessage.textContent = message;
  DOMElements.statusMessage.style.color = isError ? 'var(--danger)' : 'var(--success)';
}


// --- 3. MANEJO DE GRÁFICOS (Chart.js) ---

let applicantsChart, programsChart, passChart;

function createCharts(){
  // Gráfico de Aspirantes (Stacked Bar)
  applicantsChart = new Chart(document.getElementById('applicantsChart').getContext('2d'),{
    type:'bar',
    data:{labels:[], datasets:[]}, 
    options:{
        responsive:true, 
        scales: {
            x: { stacked: true },
            y: { stacked: true, beginAtZero: true }
        },
        plugins:{legend:{display:true}}
    }
  });

  // Gráfico de Carreras (Doughnut)
  programsChart = new Chart(document.getElementById('programsChart').getContext('2d'),{
    type: 'doughnut',
    // Usamos DEFAULT_PROGRAM_COLORS aquí solo como fallback visual inicial
    data:{labels:[],datasets:[{data:[], backgroundColor: DEFAULT_PROGRAM_COLORS, hoverOffset: 4}]},
    options:{responsive:true}
  });

  // Gráfico de % Aprobados (Línea)
  passChart = new Chart(document.getElementById('passChart').getContext('2d'),{
    type:'line',
    data:{labels:[],datasets:[{label:'% Aprobados',data:[],fill:false,tension:0.4, borderColor: DEFAULT_PROGRAM_COLORS[1]}]},
    options:{responsive:true,scales:{y:{beginAtZero:true,max:100}}}
  });
}

// Función actualizada para usar los colores fijos
function updateApplicantsChart(rows, selectedProgram){
    const years = rows.map(d => d.year);
    let datasets = [];
    
    if (selectedProgram !== 'all') {
         datasets = [{
            label: selectedProgram,
            data: rows.map(d => d.programs[selectedProgram] || 0),
            // Usa el color fijo o por defecto para la carrera seleccionada
            backgroundColor: getProgramColor(selectedProgram, 0), 
            borderRadius: 6,
        }];
    } else {
        // Barras apiladas: Crea un dataset por cada carrera, asignando color fijo
        allProgramNames.forEach((programName, index) => {
            datasets.push({
                label: programName,
                data: rows.map(d => d.programs[programName] || 0),
                // Usa getProgramColor con el índice para colores fijos o por defecto
                backgroundColor: getProgramColor(programName, index),
                borderRadius: 0,
            });
        });
    }

    applicantsChart.data.labels = years;
    applicantsChart.data.datasets = datasets;
    
    const isStacked = selectedProgram === 'all';
    applicantsChart.options.scales.x.stacked = isStacked;
    applicantsChart.options.scales.y.stacked = isStacked;
    applicantsChart.options.plugins.legend.display = isStacked;

    applicantsChart.update();
}


// Función actualizada para usar los colores fijos
function updateProgramChartData(rows){
    const programsData = aggregatePrograms(rows);
    const topN = programsData.slice(0,8);
    
    // Generar array de colores basado en los nombres de las carreras
    const backgroundColors = topN.map((p, index) => getProgramColor(p.name, index));

    if(programsChart){
        programsChart.data.labels = topN.map(p=>p.name);
        programsChart.data.datasets[0].data = topN.map(p=>p.count);
        // Asigna el array de colores fijos/por defecto
        programsChart.data.datasets[0].backgroundColor = backgroundColors;
        programsChart.update();
    }
}

function applyFilters(){
    const selectedYear = DOMElements.yearFilter.value;
    const selectedProgram = DOMElements.programFilter.value;

    let filteredRows = dataset;

    if (selectedYear !== 'all') {
        filteredRows = filteredRows.filter(d => String(d.year) === String(selectedYear));
    }

    renderTable(filteredRows);
    renderStats(filteredRows);
    updateApplicantsChart(filteredRows, selectedProgram);
    updateProgramChartData(filteredRows);
    
    if(passChart){
      passChart.data.labels = filteredRows.map(d=>d.year);
      passChart.data.datasets[0].data = filteredRows.map(d=>d.passRate);
      passChart.update();
    }
}


// --- 4. FUNCIÓN DE ORDENAMIENTO DE TABLA (Sin cambios) ---

let sortState = { key: 'year', direction: 'asc' };

function sortTable(key) {
    if (sortState.key === key) {
        sortState.direction = sortState.direction === 'asc' ? 'desc' : 'asc';
    } else {
        sortState.key = key;
        sortState.direction = 'asc';
    }

    currentDataRows.sort((a, b) => {
        const valA = a[key] || 0;
        const valB = b[key] || 0;

        let comparison = 0;
        if (valA > valB) comparison = 1;
        else if (valA < valB) comparison = -1;
        
        return sortState.direction === 'asc' ? comparison : comparison * -1;
    });

    renderTable(currentDataRows);
    
    DOMElements.dataTable.querySelectorAll('[data-sortable]').forEach(th => {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.sortable === sortState.key) {
            th.classList.add(sortState.direction === 'asc' ? 'sort-asc' : 'sort-desc');
        }
    });
}

// ... (Resto de funciones de CSV, Descarga y Event Listeners sin cambios relevantes)

function parseCSV(text){
  const lines = text.trim().split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(lines.length<2) throw new Error('CSV no contiene suficientes datos (mínimo 2 filas).');
  
  const headers = lines[0].split(',').map(h=>h.trim());
  const data = lines.slice(1).map(line=>{
    const cols = line.split(',').map(c=>c.trim());
    const row = {};
    headers.forEach((h,i)=>{row[h]=cols[i]});
    return row;
  });

  const out = data.map(r=>{
    const year = Number(r.year);
    const applicants = Number(r.applicants)||0;
    const passRate = Number(r.passRate)||0;
    const programs = {};
    
    for(const key of Object.keys(r)){
      if(!['year','applicants','passRate'].includes(key.toLowerCase())){
        const val = Number(r[key])||0; 
        if(val>0) programs[key]=val;
      }
    }
    if(isNaN(year) || isNaN(applicants) || isNaN(passRate)) throw new Error('Las columnas year, applicants y passRate deben ser números.');
    return {year,applicants,passRate,programs};
  }).filter(d=>d.year > 0);
  
  return out;
}

function downloadChart(chart, name){
  const url = chart.toBase64Image();
  const a = document.createElement('a'); a.href = url; a.download = name+'.png'; a.click();
}

function setupEventListeners(){
  DOMElements.yearFilter.addEventListener('change',()=>applyFilters());
  DOMElements.programFilter.addEventListener('change',()=>applyFilters());
  
  DOMElements.resetBtn.addEventListener('click',()=>{
    DOMElements.yearFilter.value='all';
    DOMElements.programFilter.value='all';
    applyFilters();
    showStatus('');
  });

  DOMElements.csvInput.addEventListener('change', async (e)=>{
    const f = e.target.files[0]; if(!f) return;
    showStatus('Cargando y procesando CSV...', false);
    
    try{
      const text = await f.text();
      const parsed = parseCSV(text);
      if(parsed.length){ 
        dataset = parsed.sort((a,b)=>a.year-b.year); 
        populateYears(); 
        populatePrograms(); 
        applyFilters(); 
        showStatus('CSV cargado exitosamente.', false);
      }
      else throw new Error('El CSV no contiene datos válidos después del procesamiento.');
    }catch(err){
      showStatus('Error al procesar CSV: ' + err.message, true);
    }
    DOMElements.csvInput.value = ''; 
  });

  DOMElements.dataTable.querySelectorAll('[data-sortable]').forEach(th => {
      th.addEventListener('click', (e) => {
          const key = e.target.dataset.sortable;
          if (key) {
              sortTable(key);
          }
      });
  });

  document.getElementById('dlApplicants').addEventListener('click',()=>downloadChart(applicantsChart,'aspirantes_por_carrera'));
  document.getElementById('dlPrograms').addEventListener('click',()=>downloadChart(programsChart,'carreras_mas_solicitadas'));
  document.getElementById('dlPass').addEventListener('click',()=>downloadChart(passChart,'porcentaje_aprobados'));
}

function init(){
  populateYears(); 
  populatePrograms();
  createCharts(); 
  setupEventListeners();
  sortTable('year'); 
  applyFilters(); 
}

init();