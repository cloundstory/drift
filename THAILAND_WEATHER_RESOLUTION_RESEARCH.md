# Thailand weather data resolution — checked 2026-10-08

User direction: pause visual iterations. The latest Thai short-journey study is not approved. Establish available spatial weather detail in Thailand before designing another view.

## Confirmed native forecast grid

TMD WRFDA Domain 2 is documented as **3 km across all Thailand**, with a 72-hour forecast and four model runs daily (00/06/12/18 UTC). Domain 1 is 9 km. These are numerical model grid spacings, not measurements at every grid point or a guarantee of resolving individual 3 km weather features.

Primary sources:
- https://hpc.tmd.go.th/about
- https://hpc.tmd.go.th/download

This is the finest currently operating, nationwide native wind-and-rain grid verified during this research, not proof that no finer private or local source exists.

## Actual public data access verified

The download page's public client uses:
`https://hpc.tmd.go.th/api/download-files?init_time=2026100800`

Response: success, 32 files, including Domain 2 wind U/V, wind direction/speed at 10 m, hourly rain, temperature, humidity and pressure. The listing also includes hourly rain NetCDF.

Read only the first 4,096 bytes of three listed CSV files using HTTP Range. All returned HTTP 206, numeric data rows, latitude/longitude and hourly forecast columns:

| Variable | File | Full file size from Content-Range | Time columns |
| --- | --- | ---: | --- |
| Wind U at 10 m | uw10m.d02.2026100800.csv | 79,944,860 bytes | 2026-10-08 00Z through 2026-10-11 00Z, 73 timestamps |
| Wind V at 10 m | vw10m.d02.2026100800.csv | 81,923,896 bytes | Same as U |
| Hourly precipitation | p1h.d02.2026100800.csv | 61,149,898 bytes | 2026-10-08 00Z through 2026-10-10 23Z, 72 timestamps |

File URLs come from the listing under `/static/csv/2026100800/`. Do not assume these dated files remain available indefinitely. This verifies bulk public data access, not the authenticated location API.

Evidence saved locally:
- `tools/tmd-download-list.json`: listing and check time.
- `tools/tmd-download-probe.json`: URLs, response metadata and bounded source samples.
- `tools/tmd-download-source.html`, `tools/tmd-download-client.js`: public page/source used to identify the actual listing endpoint. Read as evidence; not executed.

## Finer advertised output is not the same as a finer native model

Meteomatics advertises global **90 m (0.09 km) downscaled** API output using terrain information. Its own documentation states downscaling cannot recover small weather patterns absent from the source model. Do not call this native 90 m wind/rain resolution or assume its 1 km European/US regional models cover Thailand. No account/API payload or pricing was tested.

Source: https://www.meteomatics.com/en/weather-api/downscaling/

Open-Meteo's global models generally offer 9–11 km; its finer regional models depend on coverage. The latest local study explicitly uses ECMWF IFS at approximately 9 km. Requesting more coordinates does not create new native model detail.

Source: https://open-meteo.com/en/features

TMD's 2019 northern-region training guide describes a legacy 2 km domain. That historical document is not proof of currently accessible nationwide 2 km output.

Source: https://cmmet.tmd.go.th/KM_Cmmet/Km_forecast/KMforecast_graphic2019.pdf (search-extracted; direct PDF fetch timed out)

## Unresolved before production

- Authenticated TMD location API documentation could not be retrieved; no token registration or authenticated requests were made.
- Public access does not establish redistribution/commercial-use rights or an unlimited request quota. These remain unverified.
- Rainfall radar may offer finer rain detail, but the linked composite QPE downloads returned 404. No numerical radar grid spacing was verified, and radar rainfall alone does not supply a complete wind field.
- A full-grid parser, units/missing-value validation, grid geometry/coverage checks, freshness handling and cache policy have not been implemented.
- Bulk CSV files are large. A potential implementation should fetch a shared model run on the server and serve bounded tiles/route subsets; do not make each phone download a nationwide grid or each letter repeat a download. This is a design proposal only.

No renderer changes, provider integration or deployment were made in this research turn.
