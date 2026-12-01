# Relatório de testes E2E do VoltSSA

01/12/2026 · Chrome 158 (headless) · Cypress 16.5.0 · Node.js 24.11.1 · Base `c1f0db3` com as alterações locais.

## Cenários

| Número | O que testa |
| --- | --- |
| E2E-01 | Encontra o Shopping Center Lapa e abre seus detalhes |
| E2E-02 | Mostra a lista vazia e recupera os postos ao limpar a busca |
| E2E-03 | Entra no modo carro e volta à lista principal |
| E2E-04 | Inclui o estacionamento no total de uma recarga gratuita |
| E2E-05 | Mantém o posto cadastrado depois de recarregar |
| E2E-06 | Filtra por recarga gratuita e restaura a lista |
| E2E-07 | Filtra postos abertos pela hora simulada |
| E2E-08 | Mostra a incompatibilidade entre veículo e posto |
| E2E-09 | Distingue tarifa de ponta e fora de ponta |
| E2E-10 | Registra e cancela uma reserva |
| E2E-11 | Compara concorrência na fila com e sem mutex |
| E2E-12 | Bloqueia reporte remoto e aceita check-in presencial simulado |
| E2E-13 | Muda o status após três reportes de motoristas simulados |
| E2E-14 | Desenha o caminho até uma vaga na planta do subsolo |
| E2E-15 | Usa rota aproximada quando o OSRM falha e controla a navegação simulada |
| E2E-16 | Mostra os indicadores Smart City e restaura postos após falha OCPP |
| E2E-17 | Simula a divisão de potência entre dois carros |
| E2E-18 | Executa os autotestes do painel QA e registra o resultado |
| E2E-19 | Valida campos obrigatórios no cadastro |
| E2E-20 | Edita e remove um posto cadastrado |
| E2E-21 | Mostra aviso de GPS negado e oferece marcação manual |
| E2E-22 | Expande a lista e abre os detalhes no layout mobile |
| E2E-23 | Seleciona uma rota alternativa e atualiza o resumo |
| E2E-24 | Localiza o motorista e avisa quando o GPS indica outra cidade |
| E2E-25 | Abre o modo carro pela URL e filtra carregadores rápidos |
| E2E-26 | Exporta o relatório de QA em JSON |
| E2E-27 | Filtra conectores CCS2 e seleciona ordenação por confiabilidade |
| E2E-28 | Disponibiliza o manifesto e um ícone da PWA |
| E2E-29 | Inicia e encerra a navegação pelo botão Ir do modo carro |
| E2E-30 | Alterna os controles de tema claro e escuro do mapa |
| E2E-31 | Entra e sai da fila de um posto sem vagas livres |

## Execuções

| Rodada | Navegador | Resultado |
| --- | --- | --- |
| Primeira, antes da correção do E2E-01 | Electron 150 | 2 passaram, 1 falhou |
| Primeira, após a correção do E2E-01 | Chrome 158 | 3 passaram, 0 falharam |
| Segunda | Chrome 158 | 5 passaram, 0 falharam |
| Ampliação, antes de recolher a barra lateral no E2E-21 | Chrome 158 | 21 passaram, 1 falhou |
| Suíte completa, antes de ajustar o tema inicial esperado no E2E-30 | Chrome 158 | 30 passaram, 1 falhou |
| Suíte completa após o ajuste | Chrome 158 | 31 passaram, 0 falharam |

A suíte usa respostas controladas para GPS, mapas, relevo e OSRM. O caso da PWA verifica o manifesto e a disponibilidade do ícone. GPS físico, mapas e rotas ao vivo, instalação da PWA e integração com carregadores reais ficam fora desta execução.
