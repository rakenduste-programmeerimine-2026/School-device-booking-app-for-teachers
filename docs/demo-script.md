# Demo stsenaarium

Kestus umbes 10 minutit. Piloodi test kontaktisikuga on eraldi fail: `pilot-script.md`.

## Ettevalmistus (enne demo)

1. Kohalik Supabase töötab ja README käivitamise sammud 1-7 on tehtud. Enda e-post on `allowed_emails` tabelis rolliga admin.
2. Lisa teise Google'i konto e-post õpetajana (näiteks `insert into public.allowed_emails (email, role) values ('opetaja@epost.ee', 'teacher');`). Admin ja õpetaja logivad sisse eri brauseriprofiilides.
3. Lähtesta andmed (demo algab alati samast seisust):
   ```
   supabase db reset
   Get-Content -Raw supabase/demo-seed.sql | docker exec -i supabase_db_School-device-booking-app-for-teachers psql -U postgres -v ON_ERROR_STOP=1 -q
   ```
   Teise käsu järel on baasis ainult üks broneering: 20 sülearvutit 30-st järgmisel esmaspäeval, 2. tunnil (katsekasutaja "Katsebroneering"). Admini ja õpetaja `allowed_emails` read tuleb pärast `db reset` käsku uuesti lisada.
4. Käivita rakendus (`cd frontend && npm run dev`) ja ava `http://127.0.0.1:3000`.

## Käik

| # | Kes | Mida teha | Mida näidata |
|---|-----|-----------|--------------|
| 1 | Õpetaja | Logi Google'iga sisse, ava avaleht. | Seadmete valik ja vaba kogus (näiteks "10 / 30 vaba" esmaspäeval 2. tunnil). |
| 2 | Õpetaja | Tee üksikbroneering (`/broneeringud/uus`): 5 tahvelarvutit, tund valitud. | Kogus väheneb avalehel ilma lehe uuendamiseta (ava avaleht teises aknas). |
| 3 | Õpetaja | Korduv broneering (`/broneeringud/sari`): 15 sülearvutit, esmaspäeviti ja kolmapäeviti, 2. tund, terve õppeaasta. | Eelvaates on vaheajad välja jäetud ja esimene esmaspäev on konflikt (20 + 15 > 30). |
| 4 | Õpetaja | Lahenda konflikt: jäta kuupäev vahele või vähenda kogust, kinnita sari. | Kinnitamine kirjutab kõik kuupäevad või mitte ühtegi. |
| 5 | Õpetaja | `/broneeringud/minu`: vali sari, kustuta "see ja kõik järgnevad" alates valitud kuupäevast, siis kustuta hulgi kolm valitud kuupäeva. | Mineviku broneeringud jäävad alles, tulevased kaovad. |
| 6 | Admin | `/broneeringud`: ülevaade, kes mida millal broneeris, õppetöövabad perioodid märgitud. | Kõigi õpetajate broneeringud. |
| 7 | Admin | `/haldus/ajalugu`. | Õpetaja muudatused nime ja ajaga, ka kustutatud broneeringute kohta. |

## Piirangud

- Sisselogimine on ainult Google. Demo vajab kahte päris Google'i kontot, mis on `allowed_emails` tabelis.
- Vercel preview'l ei ole kohalikku `supabase db reset` käsku. Demo andmeid lähtestatakse seal Supabase'i projekti SQL-redaktoris (sama `demo-seed.sql` sisu) ja admini/õpetaja e-posti tuleb seal käsitsi lubada.
