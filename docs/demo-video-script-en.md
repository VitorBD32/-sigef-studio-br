# Demo Video Script — SIGEF Studio BR (< 3 minutes)

## 0:00 – 0:35 | Opening & The Real Problem
> "In Brazil, every rural property must be georeferenced under Federal Law 10.267 using the **SIRGAS 2000** datum and strict **INCRA / SIGEF** accuracy standards. Today, cartographic and surveying engineers still lose hours manually converting coordinates between Latitude/Longitude and UTM zones, checking vertex tolerances in spreadsheets, and assembling formal *Memoriais Descritivos* in word processors. A single typo or tolerance mistake can delay land registration for weeks.
>
> To solve this, I built **SIGEF Studio BR** — an open web platform powered by **Ruby, PostgreSQL, and AWS Amplify**."

## 0:35 – 1:15 | Architecture: Ruby Geodetic Engine + PostgreSQL
*(Show DBeaver with `geo_agrimensura_br` and the terminal running `ruby test/test_sigef_engine.rb` and `ruby bin/sigef_sync.rb`)*
> "Rural properties, survey vertices, and boundary neighbors are stored in **PostgreSQL** (`geo_agrimensura_br`). A pure-**Ruby** geodetic engine (`SigefEngine`) implements the official **GRS80** Transverse Mercator equations to project coordinates into UTM Zones 18S–25S, calculate planar azimuths, distances, and areas in hectares, and automatically audit artificial (`LA1 <= 0.50m`), natural (`LN1 <= 3.00m`), and inaccessible (`LI1 <= 7.50m`) limits — all verified by unit tests and synced into a **Jekyll** web app."

## 1:15 – 2:20 | Live Demo on AWS Amplify
*(Show the live public URL `https://main.dfakem09gfql5.amplifyapp.com` in the browser)*
> "Here is the app running live on the **AWS Amplify Free Tier**. When I select a property — like *Fazenda Santa Helena* in São Paulo or *Estância Pampa Sul* in Rio Grande do Sul — we immediately see its boundary polygon on satellite imagery, the vertex precision table, and its SIGEF compliance status.
>
> Using the live CSV simulator, if I change an artificial-limit vertex (`LA1`) to a horizontal error of `0.60m` — above INCRA's `0.50m` threshold — the platform flags a compliance alert immediately. Once fixed, the engineer can copy or export the full **Memorial Descritivo (.TXT)**, **SIGEF Spreadsheet (.CSV)**, and **GeoJSON** in one click."

## 2:20 – 2:45 | Closing & Cost
> "This project was built using the **AWS Agent Toolkit** with the `aws-amplify` skill, and it runs at **\$0.00/month** on the **AWS Amplify Free Tier**. Thanks for watching!"
