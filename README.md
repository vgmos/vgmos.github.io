# Vasu Gupta · Analog and power IC design

[vgmos.github.io](https://vgmos.github.io/) is my engineering blog. I write about the circuits I’ve designed and modeled, from the [LT83402 buck regulator](https://vgmos.github.io/projects/analog-devices-lt83402/) to a [trainable DAC](https://vgmos.github.io/projects/technion-y-flash/).

Jekyll builds the articles and figures as static HTML. JavaScript adds the interactive views, including the PCB layers, figure inspector and [buck converter calculator](https://vgmos.github.io/tools/buck-converter/).

## Find the source

- [Project articles](_projects/) supply the titles, contributions and publication links on the [homepage](_layouts/home.html).
- [Figure markup](_includes/) and [figure scripts](js/figures/) work together. The [LT83402 design notes](_includes/lt83402-design-notes.md) load the interactive package and board when the reader opens the notes.
- The calculator pairs its [controls and equations](tools/buck-converter.html) with the [model and waveform display](js/tools/buck-converter.js).

## Run locally

Use Ruby 3.4 with Bundler and Node.js 24.

```sh
bundle install
npm ci
bundle exec jekyll serve
```

Open [localhost:4000](http://localhost:4000/). GitHub Pages publishes the site from `main`.

## Run the checks

`npm run verify:fast` runs the unit tests, builds the site and checks internal links, images and scripts.

For the full suite, stop the preview server first. Playwright starts its own server on port 4000 with unpublished pages enabled so it can also test the experimental loss calculator. The visual baselines use macOS.

```sh
npx playwright install chromium webkit
npm run verify
```
