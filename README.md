# Home Assistant + Cursor Cloud Agent

Questo repository collega un **Cursor Cloud Agent** alla tua istanza Home Assistant, per diagnosticare problemi, pianificare routine/automazioni e migliorare le dashboard.

## Cosa serve da te (una tantum)

Questo agent gira **nel cloud**, quindi Home Assistant deve essere raggiungibile da Internet.

1. **Accesso remoto**
   - Preferito: [Home Assistant Cloud](https://www.nabucasa.com/) (`https://….ui.nabu.casa`)
   - In alternativa: reverse proxy / tunnel HTTPS con External URL corretta in *Impostazioni → Sistema → Rete*

2. **Abilita MCP Server (consigliato)**
   - *Impostazioni → Sistema → AI* → abilita **Model Context Protocol Server**
   - Oppure *Impostazioni → Dispositivi e servizi* → aggiungi **Model Context Protocol Server**
   - Esponi ad Assist le entità che vuoi far vedere/controllare all’AI

3. **Long-Lived Access Token**
   - Clicca sul tuo profilo (in basso a sinistra) → **Long-Lived Access Tokens** → Crea token  
     (es. nome: `Cursor Cloud Agent`)

4. **Secret nell’ambiente Cursor**
   - `HA_URL` = `https://your-home-assistant.example:8123` (senza slash finale; porta 8123 non esposta pubblicamente)
   - `HA_TOKEN` = il Long-Lived Access Token  
   - Non mettere il token nel repository Git né in chat: usalo solo come secret

## Helper REST incluso

Dopo aver impostato i secret:

```bash
python3 scripts/ha.py ping
python3 scripts/ha.py states --summary --domain light
python3 scripts/ha.py automations
python3 scripts/ha.py lovelace
python3 scripts/ha.py error-log
```

## Cosa potrò fare quando sono collegato

- Leggere stati, log errori e configurazione Lovelace
- Analizzare automazioni esistenti e proporti routine più chiare
- Aiutare a progettare/refinare dashboard
- Chiamare servizi HA solo quando me lo chiedi esplicitamente

## Sicurezza

- Usa un token dedicato e revocalo se non ti serve più
- Preferisci Home Assistant Cloud o HTTPS con autenticazione
- Non condividere `HA_TOKEN` in chat o in commit
