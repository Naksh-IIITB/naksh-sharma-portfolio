# Naksh Sharma: portfolio

The source of [naksh-iiitb.github.io/naksh-sharma-portfolio](https://naksh-iiitb.github.io/naksh-sharma-portfolio/). Plain HTML, CSS and JavaScript, with no build step.

Its main feature lets visitors pick a real 2025 Formula 1 race and compare [RaceCraft](https://github.com/Naksh-IIITB/racecraft)'s forecast with what happened.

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
| `data/races-2025.json` | Forecasts and results from RaceCraft's backtest. Each car is `[driver, forecast, low, high, actual]`, in running order when the forecast was made. `null` means it did not finish |
| `assets/` | Screenshots, the résumé and the link preview image |

The forecasts come from RaceCraft's saved parameters and reproduce its published average error of 1.65 places. The lap data behind them is from [TracingInsights](https://github.com/TracingInsights) (Apache-2.0), built on FastF1.
