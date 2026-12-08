# SIGEF Studio BR: Automating Rural Land Georeferencing in Brazil with Ruby, PostgreSQL, and AWS Amplify

*Category Tag:* `#workplace-efficiency`

## Overview
In Brazil, rural land surveying and cartographic engineering are governed by strict federal regulations (Law 10.267/2001 and INCRA's **SIGEF — Sistema de Gestão Fundiária**). Every rural property boundary must be georeferenced to the **SIRGAS 2000** datum (GRS80 ellipsoid), projected into the appropriate **UTM zone (18S–25S)**, audited against strict positional accuracy tolerances, and documented in a formal **Memorial Descritivo** for land registry offices (*Cartórios de Registro de Imóveis*).

**SIGEF Studio BR** is an open, zero-friction web platform built with **Ruby (Jekyll + a pure-Ruby GRS80 geodetic engine)**, **PostgreSQL**, **Leaflet**, and **AWS Amplify** to streamline this entire workflow for Brazilian cartographic and surveying engineers.

## Why It Matters & The Problem It Solves
Surveying offices across Brazil still lose hours on repetitive, error-prone manual steps: converting GNSS coordinates between Lat/Lon and UTM zones, checking whether each vertex satisfies INCRA's horizontal precision thresholds (`LA1 <= 0.50 m` for artificial limits, `LN1 <= 3.00 m` for natural limits, `LI1 <= 7.50 m` for inaccessible limits), computing planar azimuths and distances, and assembling ABNT/INCRA-formatted *Memoriais Descritivos* in word processors.

A single typo in a vertex code, UTM zone, or confrontation text can trigger a rejection at SIGEF or the land registry, delaying rural credit, environmental licensing (CAR), and property transactions by weeks. SIGEF Studio BR turns that multi-hour workflow into a deterministic, seconds-long audit.

## How It Works
1. **PostgreSQL Spatial Registry (`geo_agrimensura_br`):** Stores properties (`properties`), survey vertices (`vertices`), and generated audit reports (`validation_reports`).
2. **Ruby Geodetic Engine (`lib/sigef_engine.rb` & `bin/sigef_sync.rb`):** Implements the official GRS80 / SIRGAS 2000 Transverse Mercator equations, planar azimuth and Gauss (Shoelace) area calculations (in m², hectares, and *alqueire paulista*), INCRA tolerance checks, and Memorial Descritivo generation—verified by Minitest unit tests.
3. **Interactive Jekyll Web App on AWS Amplify:** Renders the PostgreSQL-synced properties alongside a live **CSV Simulator & Satellite Map (Leaflet + Esri World Imagery)** so any engineer can paste raw survey vertices, validate SIGEF compliance in real time, and export `.txt` memorials, `.csv` SIGEF sheets, and `.geojson` polygons directly from the browser.

## The "Aha" Moment
While designing the bridge between our local Ruby + PostgreSQL workflow and **AWS Amplify Hosting** (which serves static and JS/SSR web apps), we realized that **Jekyll's `_data/` pipeline** is a superpower for engineering tools: Ruby processes and validates the authoritative PostgreSQL records at build/sync time into `_data/properties.json`, while a lightweight client-side GRS80 mirror lets users run unlimited live simulations on the public AWS Amplify URL with **zero backend server latency or idle database costs**.

## Community Tip / Resource That Helped
Using **AWS Agent Toolkit** with the `aws-amplify` skill alongside the official **IBGE / INCRA SIRGAS 2000 & Manual Técnico de Posicionamento** parameters made it straightforward to keep the GRS80 constants (`a = 6,378,137.0 m`, `1/f = 298.257222101`) consistent across both Ruby and JavaScript while keeping `amplify.yml` minimal (`bundle exec jekyll build` -> `_site`).

## What I Learned & What I Would Do Differently
- **Learned:** Separating deterministic geodetic validation (Ruby + Minitest) from static edge delivery (Jekyll + AWS Amplify) gives surveying teams both auditability and instant global availability.
- **Next / Differently:** For a multi-tenant SaaS evolution, I would add **AWS Amplify Auth (Cognito)** and **AWS Lambda / API Gateway** (or Amazon RDS) so field teams can persist new surveys directly from mobile GNSS receivers in the cloud, plus direct export to INCRA's ODS/XLSX spreadsheet format.

## Cost to Run
**\$0.00/month** during development and judging under the **AWS Amplify Free Tier**:
- Static Jekyll build + CDN hosting on AWS Amplify: covered within Amplify's free build minutes (1,000 build mins/month) and free data transfer/storage tier.
- Client-side interactive calculations & exports run directly in the user's browser with zero compute cost.
