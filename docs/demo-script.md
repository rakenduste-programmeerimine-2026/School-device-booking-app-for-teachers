# Demo stsenaarium

Kestus 5 minutit. Piloodi test kontaktisikuga on eraldi fail: `pilot-script.md`.

## Ettevalmistus (enne demo)

1. Eeldused on README käivitamise sammud 1-4 (sõltuvused, Google'i OAuth, `.env` failid). Docker töötab.
2. Käivita kõik üheks käsuks (PowerShell, repo juurkaustast). `-Reset` lähtestab andmed ja lubab kaks e-posti, nii et demo algab alati samast seisust:
   ```
   ./scripts/start-demo.ps1 -Reset -Admin sinu@epost.ee -Teacher opetaja@epost.ee
   ```
   Pärast seda on järgmisel esmaspäeval, 2. tunnil broneeritud 20 sülearvutit 30-st (katsekasutaja "Katsebroneering"). Lisaks on neljal väljamõeldud õpetajal (Mari Tamm, Jaan Kask, Liis Saar, Peeter Mets) broneeringud kogu õppeaastaks, nii et ülevaade ja muudatuste ajalugu pole tühjad. Näiteks teisipäeviti 2. tunnil on sülearvuteid vaba 2 / 30. Esmaspäeviti ja kolmapäeviti on sülearvutid nende broneeringutest vabad, nii et allolevad numbrid kehtivad. Ilma `-Reset` liputa käivitab skript ainult Supabase'i ja rakenduse.
3. Ava `http://127.0.0.1:3000`. Admin ja õpetaja logivad sisse eri brauseriprofiilides (kaks Google'i kontot).

Käsitsi lähtestamine: `supabase db reset` ja seejärel
```
cmd /c "docker exec -i supabase_db_School-device-booking-app-for-teachers psql -U postgres -v ON_ERROR_STOP=1 -q < supabase\demo-seed.sql"
```

## Käik

| Aeg | Kes | Mida teha | Mida näidata |
|-----|-----|-----------|--------------|
| 0:00 | Õpetaja | Logi Google'iga sisse, ava avaleht. | Seadmed ja vaba kogus (esmaspäeval 2. tunnil "10 / 30 vaba"). |
| 0:30 | Õpetaja | Üksikbroneering (`/broneeringud/uus`): 5 tahvelarvutit. Avaleht on teises aknas lahti. | Vaba kogus uueneb ilma lehe uuendamiseta. |
| 1:30 | Õpetaja | Korduv broneering (`/broneeringud/sari`): 15 sülearvutit, esmaspäeviti ja kolmapäeviti, 2. tund, terve õppeaasta. | Eelvaates on vaheajad välja jäetud ja esimene esmaspäev on konflikt (20 + 15 > 30). |
| 2:30 | Õpetaja | Jäta konfliktne kuupäev vahele ja kinnita sari. | Kõik kuupäevad kirjutatakse korraga. |
| 3:15 | Õpetaja | `/broneeringud/minu`: kustuta sari "see ja kõik järgnevad" alates valitud kuupäevast. | Mineviku broneeringud jäävad, tulevased kaovad. |
| 4:00 | Admin | `/broneeringud`, siis `/haldus/ajalugu`. | Kõigi broneeringud, õppetöövabad perioodid märgitud, õpetaja muudatused nime ja ajaga. |

## Piirangud

- Sisselogimine on ainult Google. Demo vajab kahte päris Google'i kontot, mis on `allowed_emails` tabelis.
- Vercel preview'l ei ole kohalikku `supabase db reset` käsku. Demo andmeid lähtestatakse seal Supabase'i projekti SQL-redaktoris (sama `demo-seed.sql` sisu) ja admini/õpetaja e-posti tuleb seal käsitsi lubada.
