# Roteiro do Vídeo de Demonstração (< 3 minutos)

- **0:00 – 0:30 | O Problema (Hook):**
  - Apresentar o desafio real de Engenheiros Cartógrafos e Agrimensores no Brasil: validar coordenadas **SIRGAS 2000 / INCRA-SIGEF**, calcular azimutes/áreas e redigir o **Memorial Descritivo** sem erros manuais.
- **0:30 – 1:15 | Arquitetura (Ruby + PostgreSQL + AWS Amplify):**
  - Mostrar rapidamente o banco `geo_agrimensura_br` no PostgreSQL, o motor geodésico em Ruby (`lib/sigef_engine.rb`), os testes unitários (`ruby test/test_sigef_engine.rb`) passando e a sincronização (`ruby bin/sigef_sync.rb`).
- **1:15 – 2:20 | Aplicação ao Vivo no AWS Amplify:**
  - Abrir a URL pública no AWS Amplify.
  - Selecionar **Fazenda Santa Helena (Ribeirão Preto/SP)** e **Estância Pampa Sul (Bagé/RS)** no mapa de satélite.
  - Alterar um vértice `LA1` no Simulador CSV para `sigma_x = 0.60` (acima de `0.50 m`) e mostrar o alerta imediato de **PENDÊNCIA DE PRECISÃO** no polígono e na tabela.
  - Corrigir e clicar em **Copiar Memorial**, **Planilha SIGEF .CSV** e **Exportar GeoJSON**.
- **2:20 – 2:50 | Encerramento & Custos:**
  - Destacar que roda no **AWS Amplify Free Tier** (\$0/mês) e foi construído com o **AWS Agent Toolkit (`aws-amplify` skill)**.
