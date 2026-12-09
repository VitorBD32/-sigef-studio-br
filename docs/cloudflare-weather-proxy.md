# Proteção da Chave de Clima (Cloudflare Worker Proxy + Fallback Open-Meteo)

Para manter o repositório público no GitHub **100% livre de chaves de API expostas**, removemos a chave hardcoded do JavaScript cliente e implementamos 3 modos seguros no frontend:

1. **Cloudflare Worker Proxy (Recomendado — US\$ 0/mês):**
   - A chave Visual Crossing fica protegida como *Secret* no Cloudflare Worker ([workers/weather-proxy.js](../workers/weather-proxy.js)), com CORS restrito exclusivamente ao domínio `https://main.dfakem09gfql5.amplifyapp.com`.
   - Como publicar em 3 comandos:
     ```bash
     cd workers
     npx wrangler login
     npx wrangler secret put VISUAL_CROSSING_KEY   # cole sua nova chave rotacionada
     npx wrangler deploy
     ```
   - Depois de publicar, cole a URL do Worker (ex.: `https://sigef-weather-proxy.<seu-subdominio>.workers.dev`) em `_config.yml` (`weather_proxy_url:`) ou na própria tela do app.

2. **Chave Pessoal Local (BYOK — `localStorage`):**
   - Qualquer engenheiro pode informar sua própria chave Visual Crossing localmente no navegador sem salvá-la no Git.

3. **Fallback Automático Open-Meteo (Sem Chave API):**
   - Se nenhum proxy/chave estiver configurado, o app consulta automaticamente o **Open-Meteo** (`api.open-meteo.com`, gratuito e sem chave), garantindo que a URL pública no **AWS Amplify** funcione sempre para todos os usuários e jurados.

## Rotação da Chave Anterior
Como a chave anterior chegou a ser gravada em histórico local/envio, gere uma nova chave (ou restrinja por domínio) no painel da **Visual Crossing** (`Account -> API Key -> Regenerate Key`).
