/* =========================================================================
   SmartRestaurant · Lógica de la aplicación
   
   Estructura:
   1. Utilidades (formateo, hash, animaciones de números)
   2. Guiones del narrador (texto que aparece en cada página)
   3. Sistema Narrador (efecto máquina de escribir)
   4. Navegación SPA entre páginas
   5. Simulador de impacto
   6. Generador de facturas + toggle comparativo
   7. Inicialización
   ========================================================================= */

const App = (function () {
  'use strict';

  // -----------------------------------------------------------------------
  // 1. UTILIDADES
  // -----------------------------------------------------------------------
  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => root.querySelectorAll(sel);

  const fmtEur = (n) => new Intl.NumberFormat('es-ES', {
    style: 'currency', currency: 'EUR'
  }).format(n);
  const fmtNum = (n) => new Intl.NumberFormat('es-ES').format(n);

  /** Anima contadores con easing exponencial */
  function animateValues(container) {
    container.querySelectorAll('.val').forEach(el => {
      const target = parseFloat(el.dataset.target) || 0;
      const isInt  = Number.isInteger(target);
      const start  = performance.now();
      const duration = 1200;

      function frame(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased    = 1 - Math.pow(2, -10 * progress); // easeOutExpo
        const current  = target * eased;
        el.textContent = isInt
          ? fmtNum(Math.round(current))
          : current.toFixed(2).replace('.', ',');
        if (progress < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  /** Hash simulado para dar sensación de firma digital */
  function fakeHash(seed) {
    let h = 0;
    const str = seed + Date.now();
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h) + str.charCodeAt(i);
    const a = Math.abs(h).toString(16).padStart(8, '0');
    const b = Math.abs(h * 31).toString(16).padStart(8, '0');
    return `sha256:${(a + b).slice(0, 16)}…`;
  }

  // -----------------------------------------------------------------------
  // 2. GUIONES DEL NARRADOR
  // Cada página tiene un texto que el "presentador" va a escribir.
  // Usamos <em> para resaltar conceptos clave y <strong> para datos fuertes.
  // Los guiones están escritos como si fueses TÚ exponiendo en clase.
  // -----------------------------------------------------------------------
  const SCRIPTS = {

    home: {
      title: 'La idea: restauración sin papel',
      lines: [
        'Hola Maica!, ¿Qué tal?, hoy te presento <em>SmartRestaurant</em>, mi propuesta de innovación sostenible que nace de un problema cotidiano: el <strong>papel invisible</strong>.',
        'En España hay más de <strong>280.000 restaurantes</strong>, y entre todos imprimen <strong>15.000 millones de tickets al año</strong>. Cada uno solo se lee 3 segundos.',
        'Mi propuesta es eliminar ese papel con software. Una idea sencilla, ecosocial y con base tecnológica que puede escalar a toda Europa. <em>Empecemos.</em>'
      ]
    },

    simulator: {
      title: 'El problema, en cifras reales',
      lines: [
        'Antes de vender una solución, hay que <em>dimensionar el problema</em>. Por eso esta pantalla es un simulador interactivo.',
        'Metemos los datos de un restaurante medio: 120 clientes al día, 2 tickets por persona, 330 días abiertos. Y salen datos que <strong>nadie suele medir</strong>: metros de papel, CO₂, litros de agua.',
        'Abajo veréis también el <em>ahorro estimado</em> que conseguiría un local al cambiarse a SmartRestaurant. Es la base de nuestra propuesta de valor.'
      ]
    },

    demo: {
      title: 'La solución, en vivo',
      lines: [
        'Esta es la <em>simulación del producto</em>. A la izquierda hay un formulario como el que tendría cualquier camarero en su tablet.',
        'Al pulsar "Generar factura", la imagen de papel desaparece y se crea una <strong>factura digital real</strong> con cálculo de IVA, firma hash y envío instantáneo al cliente.',
        'Podéis alternar con el <em>interruptor antes/después</em> para ver el contraste. Esto es lo que cambiaría el día a día de miles de restaurantes.'
      ]
    },

    business: {
      title: 'Cómo convertimos la idea en empresa',
      lines: [
        'Una idea solo es viable si tiene <em>modelo de negocio</em>. El nuestro es una suscripción SaaS mensual con tres planes escalables.',
        'El margen crece mucho a partir de los <strong>500 locales activos</strong>, porque el coste marginal de servir un cliente más es casi cero: es software.',
        'El mercado potencial son los 280.000 restaurantes solo en España. Si conseguimos el <em>1%</em>, ya es un negocio estable y sostenible.'
      ]
    },

    roadmap: {
      title: 'Hacia dónde puede crecer',
      lines: [
        'Este es el <em>roadmap</em> de los próximos 18 meses. El MVP ya está hecho; lo siguiente es llegar al móvil, integrar pagos y añadir IA.',
        'Las barras de abajo proyectan el impacto acumulado si conseguimos <strong>1.000 locales activos</strong>: 450 toneladas de papel ahorradas y más de un millón de kilos de CO₂ evitados.',
        'Eso es lo que hace que SmartRestaurant sea, más que una app, una propuesta de base tecnológica con verdadero <em>impacto ecosocial</em>. Gracias Maica,¡espero que te haya gustado !.'
      ]
    }

  };

  // -----------------------------------------------------------------------
  // 3. SISTEMA NARRADOR
  // Escribe el texto letra a letra. Gestiona cola, progreso, pausas.
  // -----------------------------------------------------------------------
  const Narrator = (function () {
    const el        = $('#narrator');
    const textEl    = $('#narratorText');
    const titleEl   = $('#narratorTitle');
    const progressEl= $('#narratorProgress');
    const closeBtn  = $('#narratorClose');
    const reopenBtn = $('#narratorReopen');

    let timeoutId = null;           // setTimeout en curso
    let currentToken = 0;           // token para abortar presentaciones anteriores
    let hiddenByUser = false;       // si el usuario lo ocultó manualmente
    let lastPage = null;            // guardamos la última página para re-anunciar

    /**
     * Escribe una línea letra a letra respetando el HTML embebido.
     * @param {string} html - Texto con <em>, <strong>…
     * @param {number} token - Para abortar si cambiamos de página
     * @returns {Promise<void>}
     */
    function typeLine(html, token) {
      return new Promise(resolve => {
        textEl.innerHTML = '';
        // Parsea el HTML en tokens: o un nodo (abrir/contenido/cerrar) o un carácter de texto
        const parser = document.createElement('div');
        parser.innerHTML = html;

        // Recogemos todos los caracteres finales con sus "anidamientos"
        // de forma que cada carácter se anexe al último elemento abierto.
        const steps = [];
        function walk(node, openTags) {
          node.childNodes.forEach(child => {
            if (child.nodeType === Node.TEXT_NODE) {
              for (const ch of child.textContent) {
                steps.push({ type: 'char', char: ch, openTags: [...openTags] });
              }
            } else if (child.nodeType === Node.ELEMENT_NODE) {
              const tag = child.tagName.toLowerCase();
              steps.push({ type: 'open', tag });
              walk(child, [...openTags, tag]);
              steps.push({ type: 'close', tag });
            }
          });
        }
        walk(parser, []);

        // Reconstrucción progresiva
        let html_so_far = '';
        let i = 0;

        function tick() {
          if (token !== currentToken || hiddenByUser) { resolve(); return; }

          // Consumir caracteres hasta el siguiente carácter visible
          while (i < steps.length && steps[i].type !== 'char') {
            const s = steps[i];
            if (s.type === 'open') html_so_far += `<${s.tag}>`;
            if (s.type === 'close') html_so_far += `</${s.tag}>`;
            i++;
          }
          if (i >= steps.length) {
            textEl.innerHTML = html_so_far + '<span class="caret"></span>';
            resolve();
            return;
          }

          const s = steps[i];
          html_so_far += s.char;
          // Cerramos temporalmente los tags abiertos para que el caret
          // quede siempre al final del texto visible
          const tempClose = [...s.openTags].reverse().map(t => `</${t}>`).join('');
          textEl.innerHTML = html_so_far + tempClose
            + '<span class="caret"></span>';
          i++;

          // Velocidad variable: pausa extra en puntos y comas
          let delay = 22 + Math.random() * 14;
          const lastChar = s.char;
          if (',;:'.includes(lastChar)) delay = 180;
          if ('.!?'.includes(lastChar)) delay = 340;

          timeoutId = setTimeout(tick, delay);
        }
        tick();
      });
    }

    /** Pausa helper que se cancela si cambiamos de token */
    function wait(ms, token) {
      return new Promise(resolve => {
        timeoutId = setTimeout(() => {
          if (token !== currentToken || hiddenByUser) return resolve();
          resolve();
        }, ms);
      });
    }

    /**
     * Anuncia el guion de una página.
     * @param {string} pageKey - Clave en SCRIPTS
     */
    async function announce(pageKey) {
      const script = SCRIPTS[pageKey];
      if (!script) return;

      lastPage = pageKey;

      // Si el usuario lo ocultó manualmente, no lo relanzamos automáticamente.
      // Solo mostramos el botón flotante para que pueda reabrirlo.
      if (hiddenByUser) {
        reopenBtn.classList.add('visible');
        return;
      }

      // Abortar cualquier presentación previa
      currentToken++;
      const token = currentToken;
      if (timeoutId) clearTimeout(timeoutId);

      // Mostrar narrador, ocultar botón flotante
      el.classList.add('visible');
      reopenBtn.classList.remove('visible');
      titleEl.textContent = script.title;
      progressEl.style.width = '0%';

      const totalLines = script.lines.length;

      for (let lineIdx = 0; lineIdx < totalLines; lineIdx++) {
        if (token !== currentToken || hiddenByUser) return;

        // Actualizar progreso ANTES de la línea
        progressEl.style.width = `${(lineIdx / totalLines) * 100}%`;

        // Escribir la línea
        await typeLine(script.lines[lineIdx], token);
        if (token !== currentToken || hiddenByUser) return;

        // Pausa entre líneas (excepto la última)
        if (lineIdx < totalLines - 1) {
          await wait(1200, token);
          if (token !== currentToken || hiddenByUser) return;
        }
      }

      progressEl.style.width = '100%';
      // Quitar el caret al terminar
      const caret = textEl.querySelector('.caret');
      if (caret) caret.remove();
    }

    /** Oculta el narrador: aparece el botón flotante para reabrirlo */
    function hide() {
      currentToken++; // cancela presentación en curso
      if (timeoutId) clearTimeout(timeoutId);
      el.classList.remove('visible');
      reopenBtn.classList.add('visible');
    }

    /** El usuario oculta: marcamos que no auto-aparezca al cambiar de página */
    closeBtn.addEventListener('click', () => {
      hiddenByUser = true;
      hide();
    });

    /** El usuario reabre manualmente: vuelve a escuchar la página actual */
    reopenBtn.addEventListener('click', () => {
      hiddenByUser = false;
      reopenBtn.classList.remove('visible');
      if (lastPage) announce(lastPage);
    });

    return { announce, hide };
  })();

  // -----------------------------------------------------------------------
  // 4. NAVEGACIÓN ENTRE PÁGINAS
  // -----------------------------------------------------------------------
  function setupNavigation() {
    const navBtns = $$('.nav-btn');
    const pages   = $$('.page');

    function switchPage(target) {
      const current = $(`.page.active`);
      if (current && current.dataset.page === target) return;

      // Actualizar botones
      navBtns.forEach(b =>
        b.classList.toggle('active', b.dataset.target === target)
      );

      // Cambio de página con animación
      pages.forEach(p => {
        if (p.dataset.page === target) {
          // Primero quitamos todas las active, luego añadimos la nueva
          pages.forEach(x => x.classList.remove('active'));
          // Pequeño reflow para que la transición se reinicie
          void p.offsetWidth;
          p.classList.add('active');
          // Scroll arriba por si habíamos bajado
          p.scrollTop = 0;
        }
      });

      // Lanzar el narrador para la nueva página
      setTimeout(() => Narrator.announce(target), 520);

      // Animar las barras del roadmap cuando entra esa página
      if (target === 'roadmap') animateImpactBars();
    }

    navBtns.forEach(btn => {
      btn.addEventListener('click', () => switchPage(btn.dataset.target));
    });

    // Enlaces con data-nav también navegan
    $$('[data-nav]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        switchPage(btn.dataset.nav);
      });
    });
  }

  /** Anima las barras horizontales de impacto */
  function animateImpactBars() {
    $$('.bar .fill').forEach(f => {
      const w = f.dataset.w || '0';
      // reset para relanzar animación cada vez que entramos
      f.style.width = '0%';
      requestAnimationFrame(() => {
        setTimeout(() => f.style.width = `${w}%`, 80);
      });
    });
  }

  // -----------------------------------------------------------------------
  // 5. SIMULADOR DE IMPACTO
  // -----------------------------------------------------------------------
  function setupSimulator() {
    const form = $('#simForm');
    if (!form) return;

    const placeholder   = $('#simResults .placeholder');
    const cards         = $('#simCards');
    const savingsSection= $('#savingsStats');

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const clients = Math.max(1, parseFloat($('#sim-clients').value) || 0);
      const tickets = Math.max(1, parseFloat($('#sim-tickets').value) || 0);
      const days    = Math.max(1, parseFloat($('#sim-days').value)    || 0);

      // Cálculos principales (fórmulas comentadas en README)
      const yearlyTickets = Math.round(clients * tickets * days);
      const paperMeters   = Math.round(yearlyTickets * 0.15);
      const paperKg       = paperMeters * 0.8 / 1000;
      const cost          = Math.round(paperMeters * 0.015 + 120);
      const trees         = Math.max(1, Math.round(paperKg * 0.017 * 100) / 100);
      const co2           = Math.round(paperKg * 3.2);
      const water         = Math.round(paperKg * 30);

      // Ahorros
      const paperCost   = Math.round(paperMeters * 0.015);
      const energyKWh   = Math.round(yearlyTickets * 0.002);
      const timeSaved   = Math.round(yearlyTickets * 0.5 / 60);
      const wasteKg     = Math.round(paperKg * 0.9);
      const transportKm = Math.round(days / 7 * 15);
      const totalSavings= Math.round(cost + (timeSaved * 12) + (energyKWh * 0.15));

      // Asignar targets
      const results = [yearlyTickets, paperMeters, cost, trees, co2, water];
      cards.querySelectorAll('.val').forEach((el, i) => {
        el.dataset.target = results[i];
      });

      const savingsValues = [paperCost, energyKWh, timeSaved, wasteKg, transportKm, totalSavings];
      savingsSection.querySelectorAll('.val').forEach((el, i) => {
        el.dataset.target = savingsValues[i];
      });

      // Mostrar
      if (placeholder) placeholder.style.display = 'none';
      cards.hidden = false;
      savingsSection.hidden = false;

      // Animar contadores
      animateValues(cards);
      animateValues(savingsSection);
    });
  }

  // -----------------------------------------------------------------------
  // 6. DEMO DE FACTURA + TOGGLE
  // -----------------------------------------------------------------------
  function setupDemo() {
    const form = $('#invForm');
    if (!form) return;

    const paperInvoice = $('#paperInvoice');
    const invoiceBox   = $('#invoiceBox');
    let counter = 1024;

    /** Lee el formulario y rellena la factura digital */
    function populateInvoice() {
      const name    = $('#inv-name').value.trim()    || 'Cliente Demo';
      const cif     = $('#inv-cif').value.trim()     || '00000000X';
      const concept = $('#inv-concept').value.trim() || 'Servicio';
      const base    = parseFloat($('#inv-amount').value) || 0;
      const vatRate = parseFloat($('#inv-vat').value) || 10;

      const vatAmt = base * (vatRate / 100);
      const total  = base + vatAmt;
      counter++;

      $('#r-name').textContent    = name;
      $('#r-cif').textContent     = cif;
      $('#r-concept').textContent = concept;
      $('#r-base').textContent    = fmtEur(base);
      $('#r-vat').textContent     = `${vatRate}% (${fmtEur(vatAmt)})`;
      $('#r-total').textContent   = fmtEur(total);
      $('#r-hash').textContent    = fakeHash(name + cif + base);
      $('.inv-id').textContent    = `#SR-${String(counter).padStart(6, '0')}`;
      $('.inv-date').textContent  = new Date().toLocaleDateString('es-ES', {
        day: '2-digit', month: 'long', year: 'numeric'
      });
    }

    function showDigital() {
      populateInvoice();
      if (paperInvoice) {
        paperInvoice.classList.add('fade-out');
      }
      setTimeout(() => {
        if (paperInvoice) paperInvoice.style.display = 'none';
        invoiceBox.hidden = false;
        invoiceBox.classList.remove('fade-in');
        void invoiceBox.offsetWidth;
        invoiceBox.classList.add('fade-in');
        try { if (window.lucide) lucide.createIcons(); } catch (e) {}
      }, 500);
    }

    function showPaper() {
      if (paperInvoice) {
        paperInvoice.style.display = 'flex';
        // reflow para reaparecer con animación
        void paperInvoice.offsetWidth;
        paperInvoice.classList.remove('fade-out');
      }
      invoiceBox.hidden = true;
    }

    // Submit: generar digital
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      showDigital();
      // Activar toggle en "Después"
      $$('.ct-btn').forEach(b => b.classList.toggle('active', b.dataset.state === 'after'));
    });

    // Toggle comparativa
    $$('.ct-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('.ct-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (btn.dataset.state === 'before') showPaper();
        else showDigital();
      });
    });

    // Actualización en vivo al escribir (si ya está visible la digital)
    ['inv-name','inv-cif','inv-concept','inv-amount','inv-vat'].forEach(id => {
      const input = document.getElementById(id);
      if (input) {
        input.addEventListener('input', () => {
          if (!invoiceBox.hidden) {
            // solo re-llenamos, no cambiamos ID/hash
            const name    = $('#inv-name').value.trim()    || 'Cliente Demo';
            const cif     = $('#inv-cif').value.trim()     || '00000000X';
            const concept = $('#inv-concept').value.trim() || 'Servicio';
            const base    = parseFloat($('#inv-amount').value) || 0;
            const vatRate = parseFloat($('#inv-vat').value) || 10;
            const vatAmt  = base * (vatRate / 100);
            const total   = base + vatAmt;

            $('#r-name').textContent    = name;
            $('#r-cif').textContent     = cif;
            $('#r-concept').textContent = concept;
            $('#r-base').textContent    = fmtEur(base);
            $('#r-vat').textContent     = `${vatRate}% (${fmtEur(vatAmt)})`;
            $('#r-total').textContent   = fmtEur(total);
          }
        });
      }
    });
  }

  // -----------------------------------------------------------------------
  // 7. INICIALIZACIÓN
  // -----------------------------------------------------------------------
  function init() {
    setupNavigation();
    setupSimulator();
    setupDemo();

    // Auto-cálculo inicial del simulador (para que haya datos)
    setTimeout(() => {
      const simForm = $('#simForm');
      if (simForm) simForm.dispatchEvent(new Event('submit'));
    }, 300);

    // Lanzar el narrador de la página inicial
    setTimeout(() => Narrator.announce('home'), 800);

    console.log(
      '%c🌱 SmartRestaurant%c — Proyecto de innovación sostenible · 2026',
      'background:#2A5A38;color:#FFFDF7;font-weight:700;padding:6px 10px;border-radius:6px;',
      'color:#355F46;padding:6px 0;'
    );
  }

  return { init };
})();
