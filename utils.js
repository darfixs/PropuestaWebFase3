/* ================================================================
   SmartRestaurant · Lógica App (utils.js)
   Navegación SPA, simulador, demo factura, animaciones
================================================================ */
const App = (function () {
  'use strict';

  // Estado y utilidades
  let currentCounter = 1024;
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const fmtEur = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);
  const fmtNum = (n) => new Intl.NumberFormat('es-ES').format(n);

  /**
   * Animación suave de contadores
   */
  function animateValues(container) {
    container.querySelectorAll('.val').forEach(el => {
      const target = parseFloat(el.dataset.target) || 0;
      const start = performance.now();
      const duration = 1200;
      const isInt = Number.isInteger(target);

      function frame(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(2, -10 * progress); // easeOutExpo
        const current = target * eased;
        el.textContent = isInt ? fmtNum(Math.round(current)) : current.toFixed(1).replace('.', ',');
        if (progress < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  /**
   * Hash simulado para facturas
   */
  function fakeHash(seed) {
    let h = 0;
    const str = seed + Date.now();
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h) + str.charCodeAt(i);
    const hex = Math.abs(h).toString(16).padStart(8, '0');
    const ext = Math.abs(h * 31).toString(16).padStart(8, '0');
    return `sha256:${(hex + ext).slice(0, 16)}...`;
  }

  // ----------------------------------------
  // 1. NAVEGACIÓN INFERIOR (SPA)
  // ----------------------------------------
  function setupNavigation() {
    const navBtns = $$('.nav-btn');
    const pages = $$('.page');

    function switchPage(target) {
      if ($(`[data-page="${target}"]`)?.classList.contains('active')) return;
      navBtns.forEach(b => b.classList.toggle('active', b.dataset.target === target));
      pages.forEach(p => {
        p.classList.remove('active');
        if (p.dataset.page === target) setTimeout(() => p.classList.add('active'), 50);
      });
    }

    navBtns.forEach(btn => {
      btn.addEventListener('click', () => switchPage(btn.dataset.target));
    });

    // Enlaces internos también navegan
    $$('[data-nav]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        switchPage(btn.dataset.nav);
      });
    });
  }

  // ----------------------------------------
  // 2. SIMULADOR DE IMPACTO (LÓGICA COMPLETA)
  // ----------------------------------------
  function setupSimulator() {
    const form = $('#simForm');
    const placeholder = $('#simResults .placeholder');
    const cards = $('#simCards');
    const savingsSection = $('#savingsStats');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const clients = Math.max(1, parseFloat($('#sim-clients').value) || 0);
      const tickets = Math.max(1, parseFloat($('#sim-tickets').value) || 0);
      const days = Math.max(1, parseFloat($('#sim-days').value) || 0);

      // Cálculos principales
      const yearlyTickets = Math.round(clients * tickets * days);
      const paperMeters = Math.round(yearlyTickets * 0.15);
      const paperKg = paperMeters * 0.8 / 1000;
      const cost = Math.round(paperMeters * 0.015 + 120);
      const trees = Math.max(1, (paperKg * 0.017 * 100).toFixed(2));
      const co2 = Math.round(paperKg * 3.2);
      const water = Math.round(paperKg * 30);

      // Cálculos de ahorro
      const paperCost = Math.round(paperMeters * 0.015);
      const energyKWh = Math.round(yearlyTickets * 0.002); // 0.002 kWh por ticket
      const timeSaved = Math.round(yearlyTickets * 0.5 / 60); // 0.5 min por ticket
      const wasteKg = Math.round(paperKg * 0.9); // 90% residuo
      const transportKm = Math.round(days / 7 * 15); // 15 km por entrega semanal
      const totalSavings = Math.round(cost + (timeSaved * 12) + (energyKWh * 0.15));

      // Asignar valores a tarjetas principales
      const results = [yearlyTickets, paperMeters, cost, trees, co2, water];
      cards.querySelectorAll('.val').forEach((el, i) => el.dataset.target = results[i]);

      // Asignar valores a tarjetas de ahorro
      const savingsValues = [paperCost, energyKWh, timeSaved, wasteKg, transportKm, totalSavings];
      savingsSection.querySelectorAll('.val').forEach((el, i) => {
        el.dataset.target = savingsValues[i];
      });

      // Mostrar resultados
      placeholder.style.display = 'none';
      cards.hidden = false;
      savingsSection.hidden = false;
      
      // Animar contadores
      animateValues(cards);
      animateValues(savingsSection);
      
      // Scroll suave en móvil
      if (window.innerWidth < 960) {
        setTimeout(() => {
          savingsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 300);
      }
    });
  }

  // ----------------------------------------
  // 3. DEMO FACTURA & COMPARATIVA
  // ----------------------------------------
  function setupDemo() {
    const form = $('#invForm');
    const preview = $('#demoPreview');
    const paperInvoice = $('#paperInvoice');
    const invoiceBox = $('#invoiceBox');

    // Generar factura
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#inv-name').value.trim() || 'Cliente';
      const cif = $('#inv-cif').value.trim() || '00000000X';
      const concept = $('#inv-concept').value.trim() || 'Servicio';
      const base = parseFloat($('#inv-amount').value) || 0;
      const vatRate = parseFloat($('#inv-vat').value) || 10;

      const vatAmt = base * (vatRate / 100);
      const total = base + vatAmt;
      currentCounter++;
      const id = `#SR-${String(currentCounter).padStart(6, '0')}`;

      $('#r-name').textContent = name;
      $('#r-cif').textContent = cif;
      $('#r-concept').textContent = concept;
      $('#r-base').textContent = fmtEur(base);
      $('#r-vat').textContent = `${vatRate}% (${fmtEur(vatAmt)})`;
      $('#r-total').textContent = fmtEur(total);
      $('#r-hash').textContent = fakeHash(name + cif + base);
      $('.inv-id').textContent = id;
      $('.inv-date').textContent = new Date().toLocaleDateString('es-ES', { day:'2-digit', month:'long', year:'numeric' });

      // Transición: Ocultar papel, mostrar digital
      if (paperInvoice) {
        paperInvoice.classList.add('fade-out');
      }

      setTimeout(() => {
        if (paperInvoice) paperInvoice.style.display = 'none';
        invoiceBox.hidden = false;
        invoiceBox.classList.add('fade-in');
        lucide.createIcons();
      }, 500);
    });

    // Toggle comparativa
    const btns = $$('.ct-btn');
    btns.forEach(b => b.addEventListener('click', () => {
      btns.forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      const state = b.dataset.state;
      
      if (state === 'before') {
        // Volver a mostrar papel
        if (paperInvoice) {
          paperInvoice.style.display = 'flex';
          paperInvoice.classList.remove('fade-out');
        }
        invoiceBox.hidden = true;
        invoiceBox.classList.remove('fade-in');
      } else {
        // Mostrar digital
        if (paperInvoice) paperInvoice.style.display = 'none';
        if (invoiceBox.hidden) {
          form.querySelector('button').click();
        } else {
          invoiceBox.hidden = false;
        }
      }
    }));
  }

  // ----------------------------------------
  // INICIALIZACIÓN
  // ----------------------------------------
  function init() {
    setupNavigation();
    setupSimulator();
    setupDemo();
    // Lanzar cálculo inicial automático
    setTimeout(() => {
      if ($('#simForm')) $('#simForm').dispatchEvent(new Event('submit'));
    }, 600);
  }

  return { init };
})();