const byTestId = (id) => cy.get(`[data-testid="${id}"]`);

const stationButtons = '[data-testid^="station-list-item-"]';

function openStation(search, id) {
  byTestId('input-search').type(search);
  byTestId(`station-list-item-${id}`).click();
}

function setSimulatedHour(hour) {
  byTestId('slider-sim-hour').then(($slider) => {
    const slider = $slider[0];
    const win = slider.ownerDocument.defaultView;
    const { set } = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value');
    set.call(slider, String(hour));
    slider.dispatchEvent(new win.Event('input', { bubbles: true }));
  });
  byTestId('slider-sim-hour').should('have.value', String(hour));
}

describe('VoltSSA', () => {
  beforeEach(() => {
    // Os fluxos desta suíte usam a interface, sem depender do serviço de mapas.
    cy.intercept('GET', 'https://tiles.openfreemap.org/styles/liberty', {
      body: { version: 8, sources: {}, layers: [] },
      headers: { 'access-control-allow-origin': '*' },
    });
    cy.visit('/', {
      onBeforeLoad(win) {
        // Mantém a permissão de localização pendente durante a abertura.
        cy.stub(win.navigator.permissions, 'query')
          .withArgs({ name: 'geolocation' })
          .resolves({ state: 'prompt' });
      },
    });
  });

  it('E2E-01: encontra o Shopping Center Lapa e abre seus detalhes', () => {
    byTestId('input-search').type('Shopping Center Lapa');
    byTestId('visible-count').should('have.text', '1');
    byTestId('station-list-item-shopping-center-lapa').should('be.visible').click();
    byTestId('drawer-station-name').should('be.visible').and('have.text', 'Shopping Center Lapa');

    byTestId('btn-close-drawer').click();
    byTestId('station-drawer').should('have.attr', 'aria-hidden', 'true');
    byTestId('drawer-station-name').should('not.exist');
  });

  it('E2E-02: mostra a lista vazia e recupera os postos ao limpar a busca', () => {
    byTestId('input-search').type('zzz-posto-inexistente');
    byTestId('visible-count').should('have.text', '0');
    byTestId('empty-list').should('be.visible');
    cy.get('[data-testid^="station-list-item-"]').should('not.exist');

    byTestId('btn-reset-filters').click();
    byTestId('input-search').should('have.value', '');
    byTestId('empty-list').should('not.exist');
    cy.get('[data-testid^="station-list-item-"]').should('have.length.greaterThan', 1);
  });

  it('E2E-03: entra no modo carro e volta à lista principal', () => {
    byTestId('btn-car-mode').click();
    byTestId('car-mode').should('be.visible');
    byTestId('car-station-list').should('be.visible');

    byTestId('btn-exit-car-mode').click();
    byTestId('car-mode').should('not.exist');
    byTestId('station-list').should('be.visible');
  });

  it('E2E-04: inclui o estacionamento no total de uma recarga gratuita', () => {
    byTestId('input-search').type('Salvador Shopping');
    byTestId('station-list-item-salvador-shopping').click();
    byTestId('drawer-tab-cost').click();

    byTestId('calc-start-hour').select('10');
    byTestId('calc-current-value').should('have.text', '35%');
    byTestId('calc-target-value').should('have.text', '80%');
    byTestId('calc-parking').should('have.text', 'R$\u00a015,00');
    byTestId('calc-total').should('have.text', 'R$\u00a015,00');
  });

  it('E2E-05: mantém o posto cadastrado depois de recarregar', () => {
    const stationName = 'Eletroposto Cypress Comércio';
    const stationItem = 'button[data-testid^="station-list-item-"]';

    byTestId('btn-location-comercio').click();
    byTestId('btn-add-station').click();
    byTestId('input-station-name').type(stationName);
    byTestId('input-station-neighborhood').type('Comércio');
    byTestId('btn-station-use-my-location').click();
    byTestId('station-form-coords').should('have.text', '-12.97180, -38.51280');
    byTestId('btn-save-station').click();

    byTestId('station-form').should('not.exist');
    byTestId('drawer-station-name').should('have.text', stationName);

    cy.reload();
    byTestId('input-search').type(stationName);
    cy.contains(stationItem, stationName).should('be.visible').click();
    byTestId('drawer-station-name').should('have.text', stationName);
    byTestId('user-station-actions').should('be.visible');
  });

  it('E2E-06: filtra por recarga gratuita e restaura a lista', () => {
    cy.get(stationButtons).its('length').then((total) => {
      byTestId('filter-free').click().should('have.attr', 'aria-pressed', 'true');
      byTestId('station-list-item-salvador-shopping').should('exist');
      byTestId('station-list-item-posto-dulce').should('not.exist');
      cy.get(stationButtons).should('have.length.lessThan', total);
      byTestId('btn-reset-filters').click();
      cy.get(stationButtons).should('have.length', total);
    });
  });

  it('E2E-07: filtra postos abertos pela hora simulada', () => {
    setSimulatedHour(3);
    byTestId('filter-open-now').click();
    byTestId('station-list-item-salvador-shopping').should('not.exist');
    byTestId('station-list-item-posto-dulce').should('exist');
    setSimulatedHour(12);
    byTestId('station-list-item-salvador-shopping').should('exist');
  });

  it('E2E-08: mostra a incompatibilidade entre veículo e posto', () => {
    byTestId('select-vehicle').select('nissan-leaf');
    openStation('Posto Dulce', 'posto-dulce');
    byTestId('drawer-badge-incompatible').should('contain.text', 'Nissan Leaf');
    byTestId('filter-compatible').click();
    byTestId('empty-list').should('be.visible');
  });

  it('E2E-09: distingue tarifa de ponta e fora de ponta', () => {
    openStation('Turbo Recarga', 'turbo-recarga-posto-aeroporto');
    byTestId('drawer-tab-cost').click();
    byTestId('calc-start-hour').select('10');
    byTestId('calc-bucket-offpeak').should('contain.text', '1,99');
    byTestId('calc-start-hour').select('17');
    byTestId('calc-bucket-peak').should('contain.text', '2,99');
    byTestId('calc-bucket-offpeak').should('not.exist');
  });

  it('E2E-10: registra e cancela uma reserva', () => {
    setSimulatedHour(10);
    openStation('Salvador Shopping', 'salvador-shopping');
    byTestId('drawer-tab-queue').click();
    byTestId('btn-reserve').should('contain.text', 'Reservar vaga').click();
    byTestId('my-reservation').should('contain.text', 'Vaga reservada');
    byTestId('btn-cancel-reservation').click();
    byTestId('my-reservation').should('not.exist');
    byTestId('btn-reserve').should('be.enabled');
  });

  it('E2E-11: compara concorrência na fila com e sem mutex', () => {
    openStation('Posto Dulce', 'posto-dulce');
    byTestId('drawer-tab-queue').click();
    byTestId('btn-race-simulate').click();
    byTestId('race-result-unlocked').should('have.attr', 'data-overbooked', 'true');
    byTestId('race-result-locked').should('have.attr', 'data-overbooked', 'false');
    byTestId('race-result-locked').should('contain.text', 'fila');
  });

  it('E2E-12: bloqueia reporte remoto e aceita check-in presencial simulado', () => {
    byTestId('btn-location-comercio').click();
    openStation('Posto Dulce', 'posto-dulce');
    byTestId('btn-report-maintenance').click();
    byTestId('fraud-alert-modal').should('be.visible');
    byTestId('btn-fraud-dismiss').click();
    byTestId('fraud-alert-modal').should('not.exist');
    byTestId('btn-simulate-presence').click();
    byTestId('user-distance-to-station').should('contain.text', 'Você está no local');
    byTestId('btn-checkin').click();
    byTestId('station-drawer').find('[data-status="maintenance"]').should('exist');
  });

  it('E2E-13: muda o status após três reportes de motoristas simulados', () => {
    openStation('Posto Dulce', 'posto-dulce');
    cy.contains('summary', 'Simular reportes de outros motoristas').click();
    byTestId('btn-sim-report-busy').click();
    byTestId('votes-busy').should('have.text', '1/3');
    byTestId('btn-sim-report-busy').click();
    byTestId('votes-busy').should('have.text', '2/3');
    byTestId('btn-sim-report-busy').click();
    byTestId('station-drawer').find('[data-status="busy"]').should('exist');
  });

  it('E2E-14: desenha o caminho até uma vaga na planta do subsolo', () => {
    openStation('Salvador Shopping', 'salvador-shopping');
    byTestId('drawer-tab-indoor').click();
    byTestId('indoor-offline-banner').should('be.visible');
    byTestId('indoor-map').find('[data-testid^="indoor-ev-spot-"][data-occupied="false"]').first().click();
    byTestId('indoor-route-path').should('have.attr', 'd').and('match', /^M.+L/);
    byTestId('indoor-instructions').should('contain.text', 'desça a rampa');
  });

  it('E2E-15: usa rota aproximada quando o OSRM falha e controla a navegação simulada', () => {
    const headers = { 'access-control-allow-origin': '*' };
    cy.intercept('GET', 'https://router.project-osrm.org/route/v1/driving/**', {
      statusCode: 503,
      headers,
    }).as('osrm');
    cy.intercept('GET', 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/**', {
      statusCode: 503,
      headers,
    });
    byTestId('btn-location-comercio').click();
    openStation('Posto Dulce', 'posto-dulce');
    byTestId('drawer-tab-route').click();
    byTestId('btn-trace-route').click();
    cy.wait('@osrm').its('response.statusCode').should('eq', 503);
    byTestId('route-panel').should('contain.text', 'rota aproximada');
    byTestId('route-real-kwh').should('contain.text', 'kWh');
    byTestId('btn-start-navigation').click();
    byTestId('nav-bar').should('be.visible');
    byTestId('btn-nav-pause').click();
    byTestId('btn-nav-pause').should('have.attr', 'aria-label', 'Continuar');
    byTestId('btn-nav-stop').click();
    byTestId('nav-bar').should('not.exist');
    byTestId('station-list').should('be.visible');
  });

  it('E2E-16: mostra os indicadores Smart City e restaura postos após falha OCPP', () => {
    byTestId('toggle-view-smartcity').click();
    byTestId('smartcity-kpis').should('be.visible');
    byTestId('desert-kpi-cajazeiras').should('contain.text', 'Cajazeiras');
    byTestId('btn-chaos-ocpp-drop').click();
    byTestId('ocpp-offline-list').should('be.visible');
    byTestId('btn-chaos-ocpp-restore').click();
    byTestId('ocpp-offline-list').should('not.exist');
    byTestId('btn-chaos-ocpp-restore').should('be.disabled');
  });

  it('E2E-17: simula a divisão de potência entre dois carros', () => {
    byTestId('toggle-view-smartcity').click();
    byTestId('select-power-split-station').select('posto-dulce');
    byTestId('power-split-visual').should('contain.text', 'Carro A · 63.5 kW');
    byTestId('btn-chaos-power-split').click();
    byTestId('power-split-visual').should('contain.text', 'Carro A · 31.8 kW')
      .and('contain.text', 'Carro B · 31.8 kW');
    byTestId('btn-chaos-power-split').click();
    byTestId('power-split-visual').should('not.contain.text', 'Carro B');
  });

  it('E2E-18: executa os autotestes do painel QA e registra o resultado', () => {
    byTestId('btn-open-qa-panel').click();
    byTestId('btn-run-selftests').click();
    byTestId('selftest-results').find('[data-passed="true"]').should('have.length.greaterThan', 0);
    byTestId('selftest-results').find('[data-passed="false"]').should('not.exist');
    byTestId('qa-log').should('contain.text', 'Suíte de autoteste');
  });

  it('E2E-19: valida campos obrigatórios no cadastro', () => {
    byTestId('btn-add-station').click();
    byTestId('btn-save-station').click();
    byTestId('station-form').should('contain.text', 'Informe um nome com pelo menos 3 letras.')
      .and('contain.text', 'Informe o bairro.')
      .and('contain.text', 'Escolha a localização no mapa.');
  });

  it('E2E-20: edita e remove um posto cadastrado', () => {
    const originalName = 'Eletroposto Cypress Inicial';
    const newName = 'Eletroposto Cypress Editado';
    byTestId('btn-location-comercio').click();
    byTestId('btn-add-station').click();
    byTestId('input-station-name').type(originalName);
    byTestId('input-station-neighborhood').type('Comércio');
    byTestId('btn-station-use-my-location').click();
    byTestId('btn-save-station').click();
    byTestId('btn-edit-station').click();
    byTestId('input-station-name').clear();
    byTestId('input-station-name').type(newName);
    byTestId('btn-save-station').click();
    byTestId('drawer-station-name').should('have.text', newName);
    byTestId('btn-remove-station').click();
    byTestId('btn-confirm-remove-station').click();
    cy.reload();
    byTestId('input-search').type(newName);
    byTestId('empty-list').should('be.visible');
  });

  it('E2E-21: mostra aviso de GPS negado e oferece marcação manual', () => {
    cy.window().then((win) => {
      cy.stub(win.navigator.geolocation, 'getCurrentPosition')
        .callsFake((_success, error) => error({ code: 1, message: 'Permission denied' }));
    });
    byTestId('btn-toggle-sidebar').click();
    byTestId('btn-locate-me').click();
    byTestId('location-notice').should('be.visible');
    byTestId('btn-location-manual').click();
    byTestId('location-notice').should('not.exist');
    byTestId('picking-location-hint').should('be.visible');
  });

  it('E2E-22: expande a lista e abre os detalhes no layout mobile', () => {
    cy.viewport(390, 844);
    byTestId('mobile-station-sheet').should('have.attr', 'data-snap', 'peek');
    byTestId('btn-sheet-handle').click();
    byTestId('mobile-station-sheet').should('have.attr', 'data-snap', 'half');
    openStation('Shopping Center Lapa', 'shopping-center-lapa');
    byTestId('drawer-station-name').should('be.visible').and('have.text', 'Shopping Center Lapa');
    byTestId('mobile-station-sheet').should('have.attr', 'data-snap', 'peek');
  });

  it('E2E-23: seleciona uma rota alternativa e atualiza o resumo', () => {
    const headers = { 'access-control-allow-origin': '*' };
    const origin = [-38.5128, -12.9718];
    const destination = [-38.5165, -12.9942];
    cy.intercept('GET', 'https://router.project-osrm.org/route/v1/driving/**', {
      headers,
      body: {
        code: 'Ok',
        routes: [
          {
            distance: 3000,
            duration: 480,
            geometry: { type: 'LineString', coordinates: [origin, destination] },
            legs: [{ steps: [] }],
          },
          {
            distance: 3800,
            duration: 600,
            geometry: { type: 'LineString', coordinates: [origin, [-38.507, -12.982], destination] },
            legs: [{ steps: [] }],
          },
        ],
      },
    }).as('osrm');
    cy.intercept('GET', 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/**', { statusCode: 503, headers });
    byTestId('btn-location-comercio').click();
    openStation('Posto Dulce', 'posto-dulce');
    byTestId('drawer-tab-route').click();
    byTestId('btn-trace-route').click();
    cy.wait('@osrm').its('response.statusCode').should('eq', 200);
    byTestId('route-options').find('button').should('have.length', 2);
    byTestId('route-option-0').click();
    byTestId('route-distance').should('contain.text', '3.0 km');
    byTestId('route-option-1').click().should('have.attr', 'data-active', 'true');
    byTestId('route-distance').should('contain.text', '3.8 km');
    byTestId('btn-clear-route').click();
    byTestId('route-distance').should('not.exist');
  });

  it('E2E-24: localiza o motorista e avisa quando o GPS indica outra cidade', () => {
    cy.window().then((win) => {
      const fix = (latitude, longitude) => (success) => {
        success({ coords: { latitude, longitude, accuracy: 12, heading: null } });
      };
      const gps = cy.stub(win.navigator.geolocation, 'getCurrentPosition');
      gps.onFirstCall().callsFake(fix(-12.9718, -38.5128));
      gps.onSecondCall().callsFake(fix(-23.5505, -46.6333));
    });
    byTestId('btn-toggle-sidebar').click();
    byTestId('btn-locate-me').click();
    byTestId('btn-center-location').should('be.visible');
    byTestId('location-notice').should('not.exist');
    byTestId('btn-locate-me').click();
    byTestId('location-notice').should('contain.text', 'km de Salvador');
    byTestId('btn-location-dismiss').click();
    byTestId('location-notice').should('not.exist');
  });

  it('E2E-25: abre o modo carro pela URL e filtra carregadores rápidos', () => {
    cy.visit('/?modo=carro');
    byTestId('car-mode').should('be.visible');
    byTestId('car-filter-fast').click().should('have.attr', 'aria-selected', 'true');
    byTestId('car-station-list').find('[data-testid^="car-station-"]').should(($stations) => {
      expect($stations.length).to.be.greaterThan(0);
      for (const station of $stations) expect(station.textContent).to.contain('kW DC');
    });
  });

  it('E2E-26: exporta o relatório de QA em JSON', () => {
    let reportBlob;
    cy.window().then((win) => {
      const createObjectURL = win.URL.createObjectURL.bind(win.URL);
      cy.stub(win.URL, 'createObjectURL').callsFake((blob) => {
        if (blob.type === 'application/json') reportBlob = blob;
        return createObjectURL(blob);
      });
      const click = win.HTMLAnchorElement.prototype.click;
      cy.stub(win.HTMLAnchorElement.prototype, 'click').callsFake(function () {
        if (!this.download) return click.call(this);
        expect(this.download).to.match(/^voltssa-qa-report-.+\.json$/);
      }).as('download');
    });
    byTestId('btn-open-qa-panel').click();
    byTestId('btn-qa-export-json').click();
    cy.get('@download').should('have.been.calledOnce');
    cy.then(() => reportBlob.text()).then((content) => {
      const report = JSON.parse(content);
      expect(report.network.find((station) => station.id === 'posto-dulce'))
        .to.include({ name: 'Posto Dulce', source: 'survey' });
      expect(report.context.vehicle).to.equal('BYD Dolphin Mini');
    });
  });

  it('E2E-27: filtra conectores CCS2 e seleciona ordenação por confiabilidade', () => {
    setSimulatedHour(12);
    byTestId('filter-ccs2').click();
    byTestId('station-list-item-salvador-shopping').should('not.exist');
    byTestId('station-list-item-posto-dulce').should('contain.text', 'CCS2');
    byTestId('select-sort').select('reliability');
    byTestId('select-sort').should('have.value', 'reliability');
    cy.get(stationButtons).filter('[data-blocked="false"]').should(($stations) => {
      const scores = [...$stations].map((station) => Number(station.textContent.match(/confiabilidade (\d+)%/)[1]));
      expect(scores.length).to.be.greaterThan(1);
      expect(scores).to.deep.equal([...scores].sort((a, b) => b - a));
    });
  });

  it('E2E-28: disponibiliza o manifesto e um ícone da PWA', () => {
    cy.get('link[rel="manifest"]').should('have.attr', 'href').then((href) => cy.request(href))
      .its('body').then((body) => {
        const manifest = typeof body === 'string' ? JSON.parse(body) : body;
        expect(manifest.name).to.contain('VoltSSA');
        expect(manifest.display).to.equal('standalone');
        const icon = manifest.icons.find(({ sizes }) => sizes === '192x192');
        expect(icon).to.exist;
        cy.request(icon.src).its('status').should('eq', 200);
      });
  });

  it('E2E-29: inicia e encerra a navegação pelo botão Ir do modo carro', () => {
    const headers = { 'access-control-allow-origin': '*' };
    cy.intercept('GET', 'https://router.project-osrm.org/route/v1/driving/**', { statusCode: 503, headers });
    cy.intercept('GET', 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/**', { statusCode: 503, headers });
    byTestId('btn-location-comercio').click();
    setSimulatedHour(12);
    byTestId('btn-car-mode').click();
    byTestId('car-station-list').find('button').first().click();
    byTestId('car-navigation').should('be.visible');
    byTestId('car-btn-stop').click();
    byTestId('car-navigation').should('not.exist');
    byTestId('car-station-list').should('be.visible');
  });

  it('E2E-30: alterna os controles de tema claro e escuro do mapa', () => {
    byTestId('btn-toggle-night-map').should('have.attr', 'aria-label', 'Mapa claro');
    byTestId('btn-toggle-night-map').click();
    byTestId('btn-toggle-night-map').should('have.attr', 'aria-label', 'Mapa escuro');
    byTestId('btn-toggle-night-map').click();
    byTestId('btn-toggle-night-map').should('have.attr', 'aria-label', 'Mapa claro');
  });

  it('E2E-31: entra e sai da fila de um posto sem vagas livres', () => {
    openStation('Turbo Recarga', 'turbo-recarga-posto-aeroporto');
    byTestId('drawer-tab-queue').click();
    byTestId('stat-free-slots').should('contain.text', '0');
    byTestId('btn-reserve').should('contain.text', 'Entrar na fila').click();
    byTestId('my-reservation').should('contain.text', '1º na fila');
    byTestId('btn-cancel-reservation').click();
    byTestId('my-reservation').should('not.exist');
  });
});
