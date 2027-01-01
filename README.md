# Naksh Sharma: portfolio

The source of [naksh-iiitb.github.io/naksh-sharma-portfolio](https://naksh-iiitb.github.io/naksh-sharma-portfolio/). Plain HTML, CSS and JavaScript, with no build step.

Its main feature lets visitors replay any race of the 2026 Formula 1 season lap by lap, and compare [RaceCraft](https://github.com/Naksh-IIITB/racecraft)'s forecast with what happened.

## Run it

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Every push to `main` is published by `.github/workflows/pages.yml`.

## Where things are

| File | Contents |
| --- | --- |
| `index.html` | All the text and project cards |
| `app.js` | The race explorer and the Huffman coding demo |
| `data/2026/` | One file per race from RaceCraft's 2026 test. For each lap, each car is `[driver, forecast, low, high, actual]` in running order. An actual place of `0` means it did not finish |
| `assets/` | Screenshots, the résumé and the link preview image |

The forecasts are RaceCraft's own, from a model trained only on earlier seasons. At 25%, 50% and 75% distance they reproduce its published average error of 1.45 places. The lap data behind them is from [TracingInsights](https://github.com/TracingInsights) (Apache-2.0), built on FastF1.
